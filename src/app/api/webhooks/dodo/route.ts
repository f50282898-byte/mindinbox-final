export const runtime = "edge";

import { NextResponse } from "next/server";
import { z } from "zod";
import { getDocument, setDocument } from "@/lib/google/firestore-rest";
import { log } from "@/lib/log";

export const dynamic = "force-dynamic";

// @public — Dodo Payments server-to-server webhook authenticated by Standard Webhooks HMAC-SHA256 signature verification.

const MAX_WEBHOOK_BYTES = 65_536;
const TIMESTAMP_TOLERANCE_SECONDS = 300;

const WebhookSchema = z.object({
  type: z.string().min(1).max(120),
  data: z
    .object({
      subscription_id: z.string().max(180).optional(),
      customer: z
        .object({
          customer_id: z.string().max(180).optional(),
          email: z.string().max(240).optional(),
        })
        .optional(),
      metadata: z
        .object({
          uid: z.string().min(1).max(128).optional(),
          tier: z.enum(["oracle", "sanctum"]).optional(),
          interval: z.enum(["monthly", "yearly"]).optional(),
        })
        .optional(),
    })
    .optional(),
});

function timingSafeEqual(a: Uint8Array, b: Uint8Array): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i += 1) {
    diff |= a[i]! ^ b[i]!;
  }
  return diff === 0;
}

function decodeBase64(b64: string): Uint8Array {
  const bin = atob(b64);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i += 1) {
    bytes[i] = bin.charCodeAt(i);
  }
  return bytes;
}

function encodeBase64(buf: ArrayBuffer): string {
  const bytes = new Uint8Array(buf);
  let bin = "";
  for (let i = 0; i < bytes.length; i += 1) {
    bin += String.fromCharCode(bytes[i]!);
  }
  return btoa(bin);
}

/**
 * Verifies Standard Webhooks signatures (`webhook-id`, `webhook-timestamp`,
 * `webhook-signature`) used by Dodo Payments (`whsec_...` secret).
 */
async function verifyWebhookSignature(
  rawBody: string,
  headers: Headers,
  secret: string
): Promise<boolean> {
  const webhookId = headers.get("webhook-id")?.trim();
  const timestampRaw = headers.get("webhook-timestamp")?.trim();
  const signatureHeader = headers.get("webhook-signature")?.trim();
  if (!webhookId || !timestampRaw || !signatureHeader) return false;

  const timestampSec = Number(timestampRaw);
  const nowSec = Math.floor(Date.now() / 1000);
  if (
    !Number.isFinite(timestampSec) ||
    Math.abs(nowSec - timestampSec) > TIMESTAMP_TOLERANCE_SECONDS
  ) {
    return false;
  }

  const secretRaw = secret.startsWith("whsec_") ? secret.slice(6) : secret;
  let keyBytes: Uint8Array;
  try {
    keyBytes = decodeBase64(secretRaw);
  } catch {
    keyBytes = new TextEncoder().encode(secret);
  }

  const keyCopy = new Uint8Array(keyBytes.byteLength);
  keyCopy.set(keyBytes);

  const cryptoKey = await crypto.subtle.importKey(
    "raw",
    keyCopy,
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"]
  );

  const signedContent = new TextEncoder().encode(
    `${webhookId}.${timestampRaw}.${rawBody}`
  );
  const expectedMac = await crypto.subtle.sign("HMAC", cryptoKey, signedContent);
  const expectedSig = encodeBase64(expectedMac);
  const expectedBytes = new TextEncoder().encode(expectedSig);

  const candidates = signatureHeader
    .split(" ")
    .map((part) => part.trim())
    .filter(Boolean);

  for (const part of candidates) {
    const [, value] = part.split(",", 2);
    if (!value) continue;
    const actualBytes = new TextEncoder().encode(value);
    if (timingSafeEqual(expectedBytes, actualBytes)) return true;
  }

  return false;
}

export async function POST(request: Request) {
  const secret = process.env.DODO_WEBHOOK_SECRET?.trim();
  if (!secret) {
    log.error("dodo_webhook_secret_missing");
    return NextResponse.json(
      { error: "webhook_not_configured" },
      { status: 503, headers: { "Cache-Control": "no-store" } }
    );
  }

  const raw = await request.text();
  if (!raw || raw.length > MAX_WEBHOOK_BYTES) {
    return NextResponse.json(
      { error: "invalid_payload_size" },
      { status: 413, headers: { "Cache-Control": "no-store" } }
    );
  }

  const valid = await verifyWebhookSignature(raw, request.headers, secret).catch(
    () => false
  );
  if (!valid) {
    log.warn("dodo_webhook_invalid_signature");
    return NextResponse.json(
      { error: "invalid_signature" },
      { status: 401, headers: { "Cache-Control": "no-store" } }
    );
  }

  let bodyJson: unknown;
  try {
    bodyJson = JSON.parse(raw);
  } catch {
    return NextResponse.json(
      { error: "invalid_json" },
      { status: 400, headers: { "Cache-Control": "no-store" } }
    );
  }

  const parsed = WebhookSchema.safeParse(bodyJson);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "invalid_webhook_payload" },
      { status: 400, headers: { "Cache-Control": "no-store" } }
    );
  }

  const { type, data } = parsed.data;
  const uid = data?.metadata?.uid;
  const requestedTier = data?.metadata?.tier;

  if (!uid || !requestedTier) {
    log.info("dodo_webhook_acknowledged_without_user_metadata", { type });
    return NextResponse.json(
      { ok: true, skipped: true },
      { status: 200, headers: { "Cache-Control": "no-store" } }
    );
  }

  try {
    const existing =
      (await getDocument<Record<string, unknown>>(`users/${uid}`)) ?? {};

    let nextTier: "free" | "oracle" | "sanctum" | null = null;
    if (
      type === "subscription.active" ||
      type === "subscription.renewed" ||
      type === "payment.succeeded"
    ) {
      nextTier = requestedTier;
    } else if (
      type === "subscription.cancelled" ||
      type === "subscription.expired" ||
      type === "subscription.failed"
    ) {
      nextTier = "free";
    }

    if (nextTier) {
      await setDocument(`users/${uid}`, {
        ...existing,
        subscriptionTier: nextTier,
        billingProvider: "dodo",
        dodoSubscriptionId: data?.subscription_id ?? existing.dodoSubscriptionId ?? null,
        updatedAt: new Date().toISOString(),
      });
      log.info("dodo_webhook_tier_updated", { uid, type, nextTier });
    } else {
      log.info("dodo_webhook_event_ignored", { uid, type });
    }

    return NextResponse.json(
      { ok: true },
      { status: 200, headers: { "Cache-Control": "no-store" } }
    );
  } catch {
    log.error("dodo_webhook_firestore_error", { uid, type });
    return NextResponse.json(
      { error: "webhook_processing_failed" },
      { status: 500, headers: { "Cache-Control": "no-store" } }
    );
  }
}
