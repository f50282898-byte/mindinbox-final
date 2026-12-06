"use client";

/**
 * The AI consent switch.
 *
 * One switch, stated in plain words, never pre-ticked, never bundled.
 * Turning it off stops AI reading of Journal notes immediately.
 */

import { useState } from "react";
import { Shield } from "lucide-react";
import { useJournal } from "@/lib/journal/store";

export function AiConsentSwitch({ compact = false }: { compact?: boolean }) {
  const consent = useJournal((s) => s.settings.aiJournalConsent);
  const updateSettings = useJournal((s) => s.updateSettings);
  const [confirming, setConfirming] = useState(false);

  return (
    <section
      aria-labelledby="ai-consent-title"
      className={`rounded-2xl border border-gold/25 bg-surface-1 ${compact ? "p-4" : "glass p-5"}`}
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-start gap-2.5 min-w-0 flex-1">
          <Shield className="mt-0.5 size-4 shrink-0 text-gold" aria-hidden="true" />
          <div>
            <h2
              id="ai-consent-title"
              className="display-arabic text-sm font-semibold text-ink-1"
            >
              هل يقرأ الذكاء الاصطناعي مفكرتك؟
            </h2>
            <p className="display-arabic mt-1 text-xs leading-relaxed text-ink-2">
              {consent
                ? "مفعّل: يقرأ الفيلسوف ملاحظاتك عند طلب التحليل اليومي، ويمكنك إيقافه فوراً في أي لحظة."
                : "متوقف: كل ما تكتبه هنا يبقى خاصاً على جهازك وحسابك، ولا يقرؤه الذكاء الاصطناعي أبداً."}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2.5 shrink-0">
          <button
            type="button"
            role="switch"
            aria-checked={consent}
            onClick={() => {
              if (!consent) {
                setConfirming(true);
                return;
              }
              updateSettings({ aiJournalConsent: false });
              setConfirming(false);
            }}
            className={`relative h-7 w-12 shrink-0 rounded-full border transition-colors ${
              consent ? "border-gold/60 bg-gold/25" : "border-hairline bg-surface-solid"
            }`}
          >
            <span
              aria-hidden="true"
              className={`absolute top-1 size-4 rounded-full transition-all ${
                consent ? "start-7 bg-gold" : "start-1 bg-ink-3"
              }`}
            />
            <span className="sr-only">{consent ? "مفعّل" : "غير مفعّل"}</span>
          </button>

          <span className="display-arabic text-xs font-semibold text-ink-1">
            {consent ? "مفعّل" : "غير مفعّل"}
          </span>
        </div>
      </div>

      {confirming && !consent && (
        <div className="mt-4 rounded-xl border border-gold/30 bg-surface-solid p-4">
          <p className="display-arabic text-xs leading-loose text-ink-1">
            عند التفعيل، يتمكن الفيلسوف المحاور في التحليل اليومي من قراءة مقتطفات ملاحظاتك لتقديم
            قراءة فلسفية مخصّصة، دون استخدامها في أي غرض آخر.
          </p>
          <div className="mt-3 flex flex-col-reverse gap-2 sm:flex-row">
            <button
              type="button"
              onClick={() => setConfirming(false)}
              className="btn-ghost flex-1 px-4 py-2.5 text-xs font-semibold"
            >
              اتركه متوقفاً
            </button>
            <button
              type="button"
              onClick={() => {
                updateSettings({ aiJournalConsent: true });
                setConfirming(false);
              }}
              className="btn-gold flex-1 px-4 py-2.5 text-xs font-semibold"
            >
              فعّله الآن
            </button>
          </div>
        </div>
      )}
    </section>
  );
}

export default AiConsentSwitch;
