export const runtime = "edge";

import { NextResponse } from "next/server";
import { z } from "zod";
import { authenticatedUser, requireUser } from "@/lib/auth/guards";
import { log } from "@/lib/log";
import { verifySameOrigin } from "@/lib/security/origin";

export const dynamic = "force-dynamic";

const MAX_BODY_BYTES = 2048;

const CheckoutSchema = z.object({
  tier: z.enum(["oracle", "sanctum"]),
  interval: z.enum(["monthly", "yearly"]).default("monthly"),
  note: z.string().max(512).optional(),
});

function resolveDodoProductId(
  tier: "oracle" | "sanctum",
  interval: "monthly" | "yearly"
): string | null {
  const key =
    tier === "oracle"
      ? interval === "yearly"
        ? process.env.DODO_PRODUCT_ORACLE_YEARLY
        : process.env.DODO_PRODUCT_ORACLE_MONTHLY
      : interval === "yearly"
      ? process.env.DODO_PRODUCT_SANCTUM_YEARLY
      : process.env.DODO_PRODUCT_SANCTUM_MONTHLY;
  return key?.trim() ? key.trim() : null;
}

/**
 * Initiates a Dodo Payments hosted checkout session for an authenticated member.
 *
 * When Dodo Payments credentials / product IDs are not yet configured in the
 * Cloudflare runtime (before KYC completion), returns a structured
 * `pending_activation` response so the client displays a clean confirmation modal.
 */
export async function POST(request: Request) {
  if (!verifySameOrigin(request)) {
    return NextResponse.json(
      { error: "cross_origin_forbidden" },
      { status: 403, headers: { "Cache-Control": "no-store" } }
    );
  }

  const denied = await requireUser(request);
  if (denied) return denied;

  const { uid, email } = authenticatedUser(request);

  const raw = await request.text();
  if (!raw || raw.length > MAX_BODY_BYTES) {
    return NextResponse.json(
      { error: "invalid_payload_size" },
      { status: 413, headers: { "Cache-Control": "no-store" } }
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

  const parsed = CheckoutSchema.safeParse(bodyJson);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "invalid_request", issues: parsed.error.issues },
      { status: 400, headers: { "Cache-Control": "no-store" } }
    );
  }

  const { tier, interval } = parsed.data;
  const apiKey = process.env.DODO_PAYMENTS_API_KEY?.trim();
  const productId = resolveDodoProductId(tier, interval);

  if (!apiKey || !productId) {
    log.info("checkout_pending_dodo_activation", { uid, tier, interval });
    return NextResponse.json(
      {
        ok: false,
        status: "pending_activation",
        tier,
        interval,
      },
      { status: 200, headers: { "Cache-Control": "no-store" } }
    );
  }

  const envMode = process.env.DODO_PAYMENTS_ENV === "live" ? "live" : "test";
  const baseUrl =
    envMode === "live"
      ? "https://live.dodopayments.com"
      : "https://test.dodopayments.com";
  const origin = new URL(request.url).origin;

  try {
    const res = await fetch(`${baseUrl}/checkouts`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        product_cart: [{ product_id: productId, quantity: 1 }],
        customer: email ? { email } : undefined,
        return_url: `${origin}/account?checkout=success`,
        metadata: {
          uid,
          tier,
          interval,
        },
      }),
      signal: AbortSignal.timeout(12_000),
    });

    if (!res.ok) {
      log.error("dodo_checkout_failed", { status: res.status, tier, interval });
      return NextResponse.json(
        { error: "checkout_unavailable" },
        { status: 502, headers: { "Cache-Control": "no-store" } }
      );
    }

    const session = (await res.json()) as {
      checkout_url?: string;
      session_id?: string;
    };

    if (!session.checkout_url) {
      log.error("dodo_checkout_missing_url", { tier, interval });
      return NextResponse.json(
        { error: "checkout_invalid_response" },
        { status: 502, headers: { "Cache-Control": "no-store" } }
      );
    }

    log.info("dodo_checkout_created", { uid, tier, interval });
    return NextResponse.json(
      {
        ok: true,
        checkoutUrl: session.checkout_url,
        sessionId: session.session_id ?? null,
      },
      { status: 200, headers: { "Cache-Control": "no-store" } }
    );
  } catch {
    log.error("dodo_checkout_network_error", { tier, interval });
    return NextResponse.json(
      { error: "checkout_network_error" },
      { status: 504, headers: { "Cache-Control": "no-store" } }
    );
  }
}
