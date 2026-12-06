"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { BookOpen, Check, Copy, Lock, Sparkles } from "lucide-react";
import { Markdown } from "@/components/Markdown";
import { PhilosopherPortrait } from "@/components/PhilosopherPortrait";
import { PERSONAS, getPersona } from "@/lib/ai/personas";
import { auth } from "@/lib/firebase";
import { useLocale } from "@/lib/i18n";
import { useJournal } from "@/lib/journal/store";
import { readErrorBody } from "@/lib/stream-client";
import { useAppStore } from "@/lib/store";
import { evaluateTrial, tierSatisfies } from "@/lib/tiers";

/**
 * Connected Daily Philosopher Brief (`DailyPhilosopherBrief`).
 *
 * Bridges Daily Tracker habits/thoughts AND consented Journal notes into
 * an interactive, contemporary philosophical reflection stream from the chosen
 * philosopher. Honors `aiJournalConsent` strictly: Journal notes are NEVER sent
 * to AI unless the member explicitly enabled consent in Journal settings.
 */
export function DailyPhilosopherBrief({
  source = "tracker",
}: {
  source?: "tracker" | "journal";
}) {
  const { locale } = useLocale();
  const ar = locale === "ar";

  const tier = useAppStore((s) => s.tier);
  const trialEnd = useAppStore((s) => s.trialEnd);
  const uid = useAppStore((s) => s.uid);
  const entries = useAppStore((s) => s.entries);
  const defaultPhilosopherId = useAppStore((s) => s.philosopherId);

  const notes = useJournal((s) => s.notes);
  const addNote = useJournal((s) => s.addNote);
  const aiJournalConsent = useJournal((s) => s.settings.aiJournalConsent);

  const [selectedId, setSelectedId] = useState(defaultPhilosopherId || "aurelius");
  const [reading, setReading] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [savedToNote, setSavedToNote] = useState(false);

  const trial = useMemo(() => evaluateTrial(tier, trialEnd), [tier, trialEnd]);
  const unlocked = tierSatisfies(tier, "oracle") || trial.active;

  const usableNotes = useMemo(
    () => (aiJournalConsent ? notes.slice(0, 8) : []),
    [aiJournalConsent, notes]
  );
  const usableEntries = useMemo(() => entries.slice(0, 20), [entries]);
  const totalSignals = usableEntries.length + usableNotes.length;
  const persona = getPersona(selectedId);

  const generateBrief = async () => {
    if (!unlocked || loading || totalSignals === 0) return;

    setLoading(true);
    setError(null);
    setReading(null);
    setSavedToNote(false);

    const parts: string[] = [];
    if (usableEntries.length > 0) {
      parts.push(
        "سجلات المتتبع الأخيرة:\n" +
          usableEntries.map((e) => `- [${e.kind}] ${e.text}`).join("\n")
      );
    }
    if (usableNotes.length > 0) {
      parts.push(
        "مقتطفات من المفكرة الخاصة (بموافقة العضو):\n" +
          usableNotes
            .map((n) => `- ${n.title}: ${n.content.slice(0, 240)}`)
            .join("\n")
      );
    }

    const digest = parts.join("\n\n").slice(0, 3200);
    const prompt = ar
      ? `بصفتك الفيلسوف المعاصر ${persona.nameAr}، اقرأ هذه اليوميات والملاحظات ثم اكتب لي «قراءة اليوم الفلسفية» في ٤ فقرات موجزة ودافئة: ما النمط الخفي الذي تلاحظه في يومي؟ ما موضع قوتي؟ ما النقطة التي أتهرب منها بصمت؟ وما السؤال الواحد الذي أختبر به يومي غداً؟ لا تقدّم أي تشخيص طبي أو نفسي.\n\n${digest}`
      : `As contemporary ${persona.nameEn}, read my recent logs and notes and write today's philosophical brief in 4 concise paragraphs: the recurring pattern, my quiet strength, my blind spot, and one question for tomorrow. No medical or clinical advice.\n\n${digest}`;

    try {
      const token = auth?.currentUser
        ? await auth.currentUser.getIdToken().catch(() => null)
        : null;

      const res = await fetch("/api/ai", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
        body: JSON.stringify({
          personaId: persona.id,
          messages: [{ role: "user", content: prompt }],
        }),
      });

      if (!res.ok) {
        const body = await readErrorBody(res);
        setError(
          body?.error ??
            (ar
              ? "تعذّر توليد القراءة اليومية الآن."
              : "Could not generate today's reading.")
        );
        return;
      }

      if (!res.body) {
        setError(ar ? "انقطع البث أثناء القراءة." : "Stream interrupted.");
        return;
      }

      const reader = res.body.getReader();
      const decoder = new TextDecoder();
      let buffer = "";
      let accumulated = "";

      try {
        for (;;) {
          const { done, value } = await reader.read();
          if (done) break;
          buffer += decoder.decode(value, { stream: true });

          let nl = buffer.indexOf("\n");
          while (nl !== -1) {
            const line = buffer.slice(0, nl).replace(/\r$/, "");
            buffer = buffer.slice(nl + 1);
            nl = buffer.indexOf("\n");
            if (!line.startsWith("data:")) continue;
            const payload = line.slice(5).trim();
            if (!payload || payload === "[DONE]") continue;
            try {
              const parsed = JSON.parse(payload) as {
                type?: string;
                text?: string;
                delta?: string;
                message?: string;
                error?: string;
              };
              if (parsed.type === "delta") {
                accumulated += parsed.text ?? parsed.delta ?? "";
                setReading(accumulated);
              } else if (parsed.type === "error") {
                setError(parsed.message ?? parsed.error ?? "تعذّر التوليد.");
              }
            } catch {
              // Ignore partial non-JSON lines
            }
          }
        }
      } finally {
        reader.releaseLock();
      }
    } catch {
      setError(
        ar ? "تعذّر الاتصال بخادم الذكاء الاصطناعي." : "Connection interrupted."
      );
    } finally {
      setLoading(false);
    }
  };

  const copyReading = async () => {
    if (!reading) return;
    await navigator.clipboard.writeText(reading).catch(() => null);
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  };

  const saveReadingAsNote = () => {
    if (!reading) return;
    const now = Date.now();
    addNote({
      title: ar
        ? `قراءة ${persona.nameAr} — ${new Date(now).toLocaleDateString("ar-EG")}`
        : `${persona.nameEn} Brief — ${new Date(now).toLocaleDateString("en-US")}`,
      content: reading,
      category: "philosophical",
      color: "amber",
      pinned: false,
    });
    setSavedToNote(true);
  };

  return (
    <section
      aria-labelledby="daily-philosopher-brief-heading"
      className="panel border border-gold/30 bg-surface-solid p-5 sm:p-7 shadow-lg"
    >
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="max-w-xl">
          <p className="display-latin text-[10px] tracking-[0.24em] text-gold-muted uppercase">
            DAILY AI REFLECTION · THE ORACLE
          </p>
          <h2
            id="daily-philosopher-brief-heading"
            className="display-arabic mt-1.5 flex items-center gap-2 text-xl font-bold text-ink-1"
          >
            <Sparkles className="size-4 text-gold shrink-0" aria-hidden="true" />
            <span>
              {ar ? "التحليل الفلسفي اليومي بالذكاء الاصطناعي" : "Daily AI Philosopher Brief"}
            </span>
          </h2>
          <p className="display-arabic mt-2 text-xs leading-relaxed text-ink-2">
            {ar
              ? source === "journal"
                ? "يربط الذكاء الاصطناعي بين ملاحظات مفكرتك المصرّح بقراءتها وسجلات متتبعك ليقدّم لك مرآةً يومية لنمط تفكيرك وعاداتك."
                : "يقرأ الفيلسوف سجل عاداتك وأفكارك اليومية (مع ملاحظات مفكرتك عند تفعيل الإذن) ليكشف لك الخيط الخفي وراء يومك."
              : "Connects your daily habit & thought tracker with consented journal entries to reflect back patterns, quiet strengths, and one sharpening question."}
          </p>
        </div>

        {/* Status badge: connected sources */}
        <div className="flex flex-wrap items-center gap-2 text-[11px]">
          <span className="rounded-full border border-hairline bg-surface-1 px-3 py-1 text-ink-2">
            {ar
              ? `${usableEntries.length} سجل متتبع`
              : `${usableEntries.length} tracker logs`}
          </span>
          <span className="rounded-full border border-hairline bg-surface-1 px-3 py-1 text-ink-2">
            {aiJournalConsent
              ? ar
                ? `${usableNotes.length} ملاحظة مدمجة`
                : `${usableNotes.length} journal notes`
              : ar
              ? "مفكرة خاصة (معزولة)"
              : "Journal isolated"}
          </span>
        </div>
      </div>

      {/* Philosopher Picker */}
      <div className="mt-5">
        <p className="display-arabic mb-2.5 text-xs font-medium text-ink-3">
          {ar ? "اختر الفيلسوف المحلّل ليومك:" : "Choose today's philosopher:"}
        </p>
        <div className="flex flex-wrap gap-2">
          {PERSONAS.map((p) => {
            const active = p.id === selectedId;
            return (
              <button
                key={p.id}
                type="button"
                aria-pressed={active}
                onClick={() => setSelectedId(p.id)}
                className={`inline-flex min-h-[42px] items-center gap-2 rounded-full border px-3 py-1.5 text-xs transition-all ${
                  active
                    ? "border-gold/60 bg-gold/12 text-ink-1 font-semibold ring-1 ring-gold/40"
                    : "border-hairline bg-surface-1 text-ink-2 hover:border-gold/40 hover:text-ink-1"
                }`}
              >
                <span className="size-6 shrink-0 overflow-hidden rounded-full border border-gold/30 block">
                  <PhilosopherPortrait id={p.id} size={160} width={24} height={24} />
                </span>
                <span>{ar ? p.nameAr : p.nameEn}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Action Row */}
      {unlocked ? (
        <div className="mt-6 flex flex-wrap items-center gap-3">
          <button
            type="button"
            onClick={() => void generateBrief()}
            disabled={loading || totalSignals === 0}
            className="btn-gold min-h-[44px] px-6 py-2.5 text-xs font-semibold disabled:opacity-45"
          >
            <span>
              {loading
                ? ar
                  ? `${persona.nameAr} يتأمّل في يومك…`
                  : `${persona.nameEn} is reading…`
                : ar
                ? "ولّد قراءة اليوم الفلسفية"
                : "Generate Today's Brief"}
            </span>
          </button>

          {totalSignals === 0 && (
            <span className="display-arabic text-xs text-ink-3">
              {ar
                ? "أضف إدخالاً في المتتبع أو فعّل قراءة المفكرة للبدء."
                : "Add a tracker entry or enable journal consent to start."}
            </span>
          )}

          {!aiJournalConsent && source === "tracker" && (
            <Link
              href="/journal"
              className="display-arabic text-xs text-gold-light hover:underline underline-offset-4"
            >
              {ar ? "تضمين ملاحظات المفكرة ←" : "Include journal notes ->"}
            </Link>
          )}
        </div>
      ) : (
        <div className="mt-6 flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-gold/30 bg-surface-1 p-4">
          <div className="flex items-start gap-3">
            <Lock className="mt-0.5 size-4 shrink-0 text-gold" aria-hidden="true" />
            <div>
              <p className="display-arabic text-sm font-semibold text-ink-1">
                {ar
                  ? "التحليل اليومي التلقائي متاح في عضوية العرّاف والمحراب"
                  : "Daily AI reflection is included in The Oracle & Sanctum"}
              </p>
              <p className="display-arabic mt-1 text-xs text-ink-2">
                {ar
                  ? uid
                    ? "يقرأ الفيلسوف يومياتك وعاداتك ويستخرج لك النمط الخفي وموضع القوة."
                    : "أنشئ حساباً لبدء التجربة الكاملة أو ترقَّ لفتح التحليل اليومي اللامحدود."
                  : "Unlock daily philosopher readings across your tracker logs and consented notes."}
              </p>
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-2.5">
            <Link href="/pricing" className="btn-gold px-5 py-2.5 text-xs font-semibold">
              {ar ? "ترقية العضوية" : "Upgrade"}
            </Link>
            <Link
              href={`/wisdom?philosopher=${persona.id}`}
              className="btn-ghost px-4 py-2.5 text-xs"
            >
              {ar ? "حوار سريع الآن" : "Ask now"}
            </Link>
          </div>
        </div>
      )}

      {error && (
        <p role="alert" className="display-arabic mt-4 text-xs text-gold-light">
          {error}
        </p>
      )}

      {/* Result Card */}
      {reading && (
        <article className="mt-6 rounded-2xl border border-gold/30 bg-surface-1 p-5 sm:p-6">
          <div className="mb-4 flex items-center justify-between gap-3 border-b border-hairline pb-3">
            <div className="flex items-center gap-2.5">
              <span className="size-7 shrink-0 overflow-hidden rounded-full border border-gold/35 block">
                <PhilosopherPortrait id={persona.id} size={160} width={28} height={28} />
              </span>
              <span className="display-arabic text-sm font-bold text-ink-1">
                {ar ? `قراءة ${persona.nameAr}` : `${persona.nameEn}'s Brief`}
              </span>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => void copyReading()}
                aria-label={ar ? "نسخ القراءة" : "Copy brief"}
                className="inline-flex min-h-[36px] items-center gap-1.5 rounded-full border border-hairline px-3 py-1 text-xs text-ink-2 hover:border-gold/40 hover:text-ink-1"
              >
                {copied ? <Check className="size-3.5 text-gold" /> : <Copy className="size-3.5" />}
                <span>{copied ? (ar ? "نُسخ" : "Copied") : ar ? "نسخ" : "Copy"}</span>
              </button>
              <button
                type="button"
                onClick={saveReadingAsNote}
                disabled={savedToNote}
                className="inline-flex min-h-[36px] items-center gap-1.5 rounded-full border border-hairline px-3 py-1 text-xs text-ink-2 hover:border-gold/40 hover:text-ink-1 disabled:opacity-50"
              >
                <BookOpen className="size-3.5 text-gold" />
                <span>
                  {savedToNote
                    ? ar
                      ? "حُفظت في المفكرة"
                      : "Saved"
                    : ar
                    ? "احفظ في المفكرة"
                    : "Save note"}
                </span>
              </button>
            </div>
          </div>
          <div dir="auto" className="text-[0.95rem] leading-[1.95] text-ink-1">
            <Markdown text={reading} />
          </div>
        </article>
      )}
    </section>
  );
}

export default DailyPhilosopherBrief;
