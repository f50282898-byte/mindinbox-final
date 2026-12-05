"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Check,
  ChevronDown,
  Lock,
  Minus,
  ShieldCheck,
  X,
} from "lucide-react";
import { useMemo, useState } from "react";
import { useAuth } from "@/lib/auth/AuthContext";
import { auth } from "@/lib/firebase";
import { useLocale } from "@/lib/i18n";
import { FALLBACK_SITE_CONFIG, type PricingTier } from "@/lib/site-config";
import { usePricingConfig } from "@/lib/site-config-client";
import { TIER_DEFINITIONS, type Tier } from "@/lib/tiers";

type BillingInterval = "monthly" | "yearly";

const ANNUAL_MONTHLY_EQUIVALENT: Partial<Record<Tier, number>> = {
  oracle: 15,
  sanctum: 65,
};

const COMPARISON_ROWS = [
  {
    label: { ar: "الحوارات مع الحكماء الستة", en: "Conversations with all 6 philosophers" },
    free: { ar: "٥ محادثات مجانية", en: "5 complimentary dialogues" },
    oracle: { ar: "غير محدودة", en: "Unlimited" },
    sanctum: { ar: "غير محدودة", en: "Unlimited" },
  },
  {
    label: { ar: "المناظرة الفلسفية الثلاثية", en: "3-round philosophical debates" },
    free: { ar: "معاينة الجولة الأولى", en: "Round 1 preview" },
    oracle: { ar: "كاملة مع الخلاصة", en: "Full + neutral synthesis" },
    sanctum: { ar: "كاملة مع الخلاصة", en: "Full + neutral synthesis" },
  },
  {
    label: { ar: "المفكرة الخاصة ومتتبع العادات", en: "Private journal & habit tracker" },
    free: { ar: "٣ إدخالات يومياً", en: "3 entries / day" },
    oracle: { ar: "غير محدود + مزامنة", en: "Unlimited + cloud sync" },
    sanctum: { ar: "غير محدود + مزامنة", en: "Unlimited + cloud sync" },
  },
  {
    label: { ar: "مكتبة الكتب والمختارات الفلسفية", en: "Curated books & philosophical essays" },
    free: { ar: "—", en: "—" },
    oracle: { ar: "مشمولة بالكامل", en: "Full access" },
    sanctum: { ar: "مشمولة بالكامل", en: "Full access" },
  },
  {
    label: { ar: "قراءة فلسفية لتأملاتك", en: "Philosophical reading of your entries" },
    free: { ar: "—", en: "—" },
    oracle: { ar: "قراءة يومية", en: "Daily reading" },
    sanctum: { ar: "قراءة يومية + تحليل معمّق", en: "Daily + deep analysis" },
  },
  {
    label: { ar: "الدائرة الخاصة والمقابلات الشهرية المباشرة", en: "Private circle & monthly live interviews" },
    free: { ar: "—", en: "—" },
    oracle: { ar: "—", en: "—" },
    sanctum: { ar: "مشمولة شهرياً", en: "Included monthly" },
  },
];

const FAQ_ITEMS = [
  {
    q: {
      ar: "ما العملة المعتمدة وما وسائل الدفع المتاحة؟",
      en: "What currency is used and which payment methods are accepted?",
    },
    a: {
      ar: "جميع الأسعار معروضة بالدولار الأمريكي. تُعالج المدفوعات بأمان عبر دودو بايمنتس وتدعم البطاقات الائتمانية العالمية وأبل باي وجوجل باي مع فواتير رسمية واضحة.",
      en: "All prices are in USD. Payments are securely processed by Dodo Payments, supporting global cards, Apple Pay, and Google Pay with clear receipts.",
    },
  },
  {
    q: {
      ar: "هل يمكنني الإلغاء أو استرداد المبلغ إذا لم تناسبني العضوية؟",
      en: "Can I cancel anytime or request a refund?",
    },
    a: {
      ar: "نعم. يمكنك إلغاء التجديد التلقائي في أي وقت دون رسوم، كما نمنحك ضمان استرداد كامل خلال أربعة عشر يوماً من تاريخ الاشتراك الأول وفق سياسة الاسترداد.",
      en: "Yes. You can cancel renewal anytime with no fees, and first-time subscriptions are covered by a 14-day money-back guarantee.",
    },
  },
  {
    q: {
      ar: "ما الذي تتضمنه مكتبة الكتب في عضوية العرّاف والمحراب؟",
      en: "What is included in the books & essays library?",
    },
    a: {
      ar: "مجموعة منتقاة بعناية من الكتب الفلسفية الكلاسيكية والشروحات الأدبية والرسائل التحليلية المصاحبة لأعمال القناة، مصممة للقراءة الهادئة لا للدراسة الأكاديمية الجافة.",
      en: "A hand-picked collection of classic philosophical books, literary commentaries, and companion essays created for calm reading and reflection.",
    },
  },
  {
    q: {
      ar: "كيف تُعقد الجلسات والمقابلات الشهرية المباشرة في عضوية المحراب؟",
      en: "How do monthly live sessions work in The Sanctum?",
    },
    a: {
      ar: "يجتمع أعضاء المحراب مرة كل شهر في جلسة حوارية مباشرة عبر الإنترنت لمناقشة موضوع فلسفي عميق واستضافة أسئلة الأعضاء، مع إتاحة التسجيل لاحقاً داخل المحراب.",
      en: "Sanctum members gather once a month for a live online philosophical discussion and member Q&A session, with recordings archived inside The Sanctum.",
    },
  },
];

/**
 * Pricing — Luxury three-column philosophical sanctuary membership showcase.
 * Ready for Dodo Payments checkout while handling pre-KYC pending activation cleanly.
 */
export function PricingGrid() {
  const { tiers } = usePricingConfig();
  const { locale, t } = useLocale();
  const { user } = useAuth();
  const router = useRouter();
  const ar = locale === "ar";

  const [interval, setInterval] = useState<BillingInterval>("monthly");
  const [busyTier, setBusyTier] = useState<Tier | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [activationModalTier, setActivationModalTier] = useState<Tier | null>(null);
  const [openFaq, setOpenFaq] = useState<number | null>(0);

  const shown = useMemo(() => tiers ?? FALLBACK_SITE_CONFIG.pricing, [tiers]);

  const startCheckout = async (tier: PricingTier) => {
    setErrorMsg(null);
    if (tier.id === "free") {
      router.push(user ? "/wisdom" : "/enter");
      return;
    }

    if (!user && !auth?.currentUser) {
      router.push(`/enter?next=/pricing`);
      return;
    }

    setBusyTier(tier.id);
    try {
      const current = auth?.currentUser;
      const token = current ? await current.getIdToken().catch(() => null) : null;
      if (!token) {
        router.push(`/enter?next=/pricing`);
        return;
      }

      const res = await fetch("/api/checkout", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ tier: tier.id, interval }),
      });

      const data = (await res.json().catch(() => null)) as {
        ok?: boolean;
        status?: string;
        checkoutUrl?: string;
        error?: string;
      } | null;

      if (res.ok && data?.ok && data.checkoutUrl) {
        window.location.assign(data.checkoutUrl);
        return;
      }

      if (res.ok && data?.status === "pending_activation") {
        setActivationModalTier(tier.id);
        return;
      }

      setErrorMsg(
        ar
          ? "تعذّر فتح صفحة الدفع الآن. يُرجى المحاولة بعد قليل."
          : "Could not start checkout right now. Please try again shortly."
      );
    } catch {
      setErrorMsg(
        ar
          ? "تعذّر الاتصال بخادم الدفع. تحقّق من الاتصال وأعد المحاولة."
          : "Network error reaching checkout. Please try again."
      );
    } finally {
      setBusyTier(null);
    }
  };

  return (
    <div className="mx-auto w-full max-w-6xl px-5 py-10 sm:py-16">
      {/* Header */}
      <header className="mx-auto max-w-2xl text-center">
        <p className="display-latin text-[11px] tracking-[0.26em] text-gold-muted uppercase">
          MEMBERSHIP · SANCTUARY ACCESS
        </p>
        <h1 className="display-arabic mt-2 text-3xl font-bold leading-tight text-ink-1 sm:text-5xl">
          {ar ? "العضويات" : "Membership"}
        </h1>
        <p className="display-arabic mt-4 text-base leading-relaxed text-ink-2">
          {ar
            ? "ثلاثة مستويات صُمّمت بوضوح تام. بلا رسوم خفية، وبلا عدّادات ضغط: تدفع فقط عندما تجد في المكان ما يعمّق تفكيرك."
            : "Three clear tiers designed without hidden fees or artificial countdowns. Upgrade only when the sanctuary deepens your thinking."}
        </p>

        {/* Billing Toggle */}
        <div
          role="group"
          aria-label={ar ? "فترة الفوترة" : "Billing interval"}
          className="mt-7 inline-flex items-center rounded-full border border-hairline bg-surface-1 p-1.5 shadow-sm"
        >
          <button
            type="button"
            aria-pressed={interval === "monthly"}
            onClick={() => setInterval("monthly")}
            className={`min-h-[40px] rounded-full px-5 text-xs font-semibold transition-all ${
              interval === "monthly"
                ? "bg-[var(--accent-solid)] text-[var(--text-on-accent-solid)] shadow-sm"
                : "text-ink-2 hover:text-ink-1"
            }`}
          >
            {ar ? "اشتراك شهري" : "Monthly"}
          </button>
          <button
            type="button"
            aria-pressed={interval === "yearly"}
            onClick={() => setInterval("yearly")}
            className={`min-h-[40px] rounded-full px-5 text-xs font-semibold transition-all inline-flex items-center gap-2 ${
              interval === "yearly"
                ? "bg-[var(--accent-solid)] text-[var(--text-on-accent-solid)] shadow-sm"
                : "text-ink-2 hover:text-ink-1"
            }`}
          >
            <span>{ar ? "اشتراك سنوي" : "Annual"}</span>
            <span className="rounded-full border border-gold/40 bg-gold/15 px-2 py-0.5 text-[10px] font-bold text-gold-light">
              {ar ? "وفّر ٢٠٪" : "Save 20%"}
            </span>
          </button>
        </div>
      </header>

      {errorMsg && (
        <p
          role="alert"
          className="display-arabic mx-auto mt-6 max-w-md rounded-2xl border border-gold/40 bg-surface-solid px-4 py-3 text-center text-xs text-gold-light"
        >
          {errorMsg}
        </p>
      )}

      {/* Three Cards */}
      <ul className="mt-10 grid grid-cols-1 items-stretch gap-6 lg:grid-cols-3">
        {shown.map((tier) => (
          <li key={tier.id} className="flex">
            <TierCard
              tier={tier}
              interval={interval}
              busy={busyTier === tier.id}
              onAction={() => void startCheckout(tier)}
            />
          </li>
        ))}
      </ul>

      {/* Trust & Payment Security Strip */}
      <section
        aria-label={ar ? "ضمانات الدفع والعضوية" : "Payment and membership guarantees"}
        className="mt-10 flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-hairline bg-surface-1 px-6 py-4 text-xs text-ink-2"
      >
        <div className="flex items-center gap-2.5">
          <ShieldCheck className="size-4 shrink-0 text-gold" aria-hidden="true" />
          <span className="display-arabic">
            {ar
              ? "ضمان استرداد كامل خلال ١٤ يوماً · إلغاء مرن في أي وقت"
              : "14-day money-back guarantee · Cancel anytime"}
          </span>
        </div>
        <div className="flex items-center gap-2.5">
          <Lock className="size-3.5 shrink-0 text-gold" aria-hidden="true" />
          <span className="display-arabic">
            {ar ? "دفع مشفّر وآمن عبر دودو بايمنتس" : "Encrypted global checkout via "}
            {!ar && <span lang="en">Dodo Payments</span>}
          </span>
        </div>
        <div className="flex items-center gap-4 text-ink-3">
          <Link href="/refund" className="hover:text-gold-light underline-offset-4 hover:underline">
            {t({ ar: "سياسة الاسترداد", en: "Refund policy" })}
          </Link>
          <Link href="/terms" className="hover:text-gold-light underline-offset-4 hover:underline">
            {t({ ar: "الشروط", en: "Terms" })}
          </Link>
          <Link href="/privacy" className="hover:text-gold-light underline-offset-4 hover:underline">
            {t({ ar: "الخصوصية", en: "Privacy" })}
          </Link>
        </div>
      </section>

      {/* Feature Comparison Table */}
      <section className="mt-16" aria-labelledby="compare-heading">
        <div className="mb-6">
          <h2 id="compare-heading" className="display-arabic text-2xl font-bold text-ink-1">
            {ar ? "مقارنة تفصيلية بين العضويات" : "Detailed tier comparison"}
          </h2>
          <p className="display-arabic mt-1.5 text-sm text-ink-2">
            {ar
              ? "نظرة مباشرة على ما يفتحه كل مستوى داخل الملاذ الفلسفي."
              : "A transparent view of what each membership unlocks."}
          </p>
        </div>

        <div className="glass overflow-x-auto rounded-3xl border border-hairline">
          <table className="w-full min-w-[600px] border-collapse text-start text-sm">
            <thead>
              <tr className="border-b border-hairline bg-surface-1">
                <th className="display-arabic px-5 py-4 font-semibold text-ink-1">
                  {ar ? "الميزة" : "Feature"}
                </th>
                <th className="display-arabic px-5 py-4 text-center font-semibold text-ink-2">
                  {ar ? "الزائر" : "Free"}
                </th>
                <th className="display-arabic px-5 py-4 text-center font-bold text-gold-light">
                  {ar ? "العرّاف" : "Oracle"}
                </th>
                <th className="display-arabic px-5 py-4 text-center font-semibold text-ink-1">
                  {ar ? "المحراب" : "Sanctum"}
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-hairline">
              {COMPARISON_ROWS.map((row) => (
                <tr key={row.label.en} className="hover:bg-surface-1/60 transition-colors">
                  <td className="display-arabic px-5 py-3.5 font-medium text-ink-1">
                    {t(row.label)}
                  </td>
                  <td className="px-5 py-3.5 text-center text-xs text-ink-3">{t(row.free)}</td>
                  <td className="px-5 py-3.5 text-center text-xs font-medium text-gold-light">
                    {t(row.oracle)}
                  </td>
                  <td className="px-5 py-3.5 text-center text-xs font-medium text-ink-1">
                    {t(row.sanctum)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {/* FAQ Section */}
      <section className="mt-16" aria-labelledby="faq-heading">
        <h2 id="faq-heading" className="display-arabic mb-6 text-2xl font-bold text-ink-1">
          {ar ? "أسئلة شائعة" : "Frequently asked questions"}
        </h2>
        <div className="space-y-3">
          {FAQ_ITEMS.map((item, idx) => {
            const expanded = openFaq === idx;
            return (
              <div
                key={item.q.en}
                className="glass rounded-2xl border border-hairline overflow-hidden"
              >
                <button
                  type="button"
                  aria-expanded={expanded}
                  onClick={() => setOpenFaq(expanded ? null : idx)}
                  className="flex w-full items-center justify-between gap-4 px-5 py-4 text-start min-h-[52px]"
                >
                  <span className="display-arabic text-sm font-semibold text-ink-1">
                    {t(item.q)}
                  </span>
                  <ChevronDown
                    size={16}
                    aria-hidden="true"
                    className={`shrink-0 text-gold transition-transform duration-200 ${
                      expanded ? "rotate-180" : ""
                    }`}
                  />
                </button>
                {expanded && (
                  <p className="display-arabic border-t border-hairline px-5 py-4 text-sm leading-relaxed text-ink-2">
                    {t(item.a)}
                  </p>
                )}
              </div>
            );
          })}
        </div>
      </section>

      {/* Pre-KYC Dodo Payments Activation Notice Modal */}
      {activationModalTier && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="activation-modal-title"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 px-4 backdrop-blur-sm"
          onClick={() => setActivationModalTier(null)}
        >
          <div
            className="glass-strong relative w-full max-w-md rounded-3xl border border-gold/40 bg-surface-solid p-6 sm:p-8 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <button
              type="button"
              onClick={() => setActivationModalTier(null)}
              aria-label={ar ? "إغلاق" : "Close"}
              className="absolute end-4 top-4 flex size-9 items-center justify-center rounded-full border border-hairline text-ink-3 hover:text-ink-1"
            >
              <X className="size-4" />
            </button>
            <p className="display-latin text-[10px] tracking-[0.25em] text-gold-muted uppercase">
              CHECKOUT READINESS
            </p>
            <h2
              id="activation-modal-title"
              className="display-arabic mt-2 text-2xl font-bold text-ink-1"
            >
              {ar ? "بوابة الدفع في مرحلة التفعيل النهائية" : "Checkout activation in progress"}
            </h2>
            <p className="display-arabic mt-3 text-sm leading-relaxed text-ink-2">
              {ar
                ? `نُتمّ حالياً ربط بوابة المدفوعات الدولية لعضوية ${TIER_DEFINITIONS[activationModalTier].name}. وحتى إتمام التفعيل، يمكنك الاستمتاع بتجربة المنصة مجاناً والتواصل معنا لترقية عضويتك يدوياً فورياً.`
                : `We are completing merchant activation for ${TIER_DEFINITIONS[activationModalTier].latin}. Until checkout goes live, enjoy your complimentary access or reach out for immediate concierge activation.`}
            </p>
            <div className="mt-6 flex flex-col gap-2.5 sm:flex-row">
              <Link
                href="/wisdom"
                className="btn-gold flex-1 py-3 text-center text-xs font-semibold"
              >
                {ar ? "انتقل إلى الحكماء" : "Open Wisdom"}
              </Link>
              <button
                type="button"
                onClick={() => setActivationModalTier(null)}
                className="btn-ghost flex-1 py-3 text-xs font-semibold"
              >
                {ar ? "حسناً" : "Close"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

function TierCard({
  tier,
  interval,
  busy,
  onAction,
}: {
  tier: PricingTier;
  interval: BillingInterval;
  busy: boolean;
  onAction: () => void;
}) {
  const { locale, t } = useLocale();
  const ar = locale === "ar";
  const baseUsd = TIER_DEFINITIONS[tier.id].priceUsd;
  const displayUsd =
    interval === "yearly" && ANNUAL_MONTHLY_EQUIVALENT[tier.id] !== undefined
      ? ANNUAL_MONTHLY_EQUIVALENT[tier.id]!
      : baseUsd;
  const yearlyTotal = displayUsd * 12;

  return (
    <article
      className={`glass flex w-full flex-col rounded-3xl p-6 sm:p-7 transition-transform duration-300 ${
        tier.highlighted
          ? "gold-frame ring-1 ring-gold/40 shadow-2xl"
          : "border border-hairline"
      }`}
      aria-labelledby={`tier-${tier.id}`}
    >
      <div className="flex items-start justify-between gap-2">
        <div>
          <h2 id={`tier-${tier.id}`} className="display-arabic text-2xl font-bold text-ink-1">
            {t(tier.name)}
          </h2>
          <p className="display-latin mt-0.5 text-xs tracking-[0.2em] text-ink-3 uppercase">
            {tier.latin}
          </p>
        </div>
        {tier.highlighted && (
          <span className="display-arabic shrink-0 rounded-full border border-gold/40 bg-gold/10 px-3 py-1 text-[11px] font-semibold text-gold-light">
            {ar ? "الأكثر اختياراً" : "Most chosen"}
          </span>
        )}
      </div>

      {/* Clear International USD Pricing */}
      <div className="mt-6 border-b border-hairline pb-5">
        {baseUsd === 0 ? (
          <div className="flex items-baseline gap-2">
            <span className="display-arabic text-3xl font-bold text-ink-1">
              {ar ? "مجاناً" : "Free"}
            </span>
            <span className="text-xs text-ink-3">
              {ar ? "· للبدء والتجربة" : "· To begin"}
            </span>
          </div>
        ) : (
          <>
            <div className="flex items-baseline gap-2">
              <span
                dir="ltr"
                lang="en"
                className="font-mono text-4xl font-bold tracking-tight text-ink-1"
              >
                ${displayUsd}
              </span>
              <span className="text-xs font-medium text-ink-2">
                {ar ? "دولار أمريكي / شهرياً" : "USD / month"}
              </span>
            </div>
            <p className="mt-1.5 text-xs text-ink-3">
              {interval === "yearly" ? (
                ar ? (
                  <>
                    تُدفع سنوياً (
                    <span dir="ltr" lang="en" className="font-mono text-ink-2">
                      ${yearlyTotal} USD
                    </span>
                    )
                  </>
                ) : (
                  `Billed annually ($${yearlyTotal} USD/yr)`
                )
              ) : ar ? (
                "فوترة شهرية مرنة بالدولار الأمريكي"
              ) : (
                "Flexible monthly USD billing"
              )}
            </p>
          </>
        )}
      </div>

      <p className="display-arabic mt-5 text-sm leading-relaxed text-ink-2">{t(tier.tagline)}</p>

      <button
        type="button"
        onClick={onAction}
        disabled={busy}
        className={`mt-6 inline-flex min-h-[46px] w-full items-center justify-center gap-2 rounded-full px-6 py-3 text-sm font-semibold transition-all disabled:opacity-50 ${
          tier.highlighted ? "btn-gold" : "btn-ghost"
        }`}
      >
        {busy ? (ar ? "جارٍ التجهيز…" : "Preparing…") : t(tier.cta)}
      </button>

      {/* Included features */}
      <section className="mt-7 flex-1">
        <h3 className="display-arabic mb-3 text-xs font-bold tracking-wider text-gold-light uppercase">
          {ar ? "ما يشمله هذا المستوى" : "Included"}
        </h3>
        <ul className="flex flex-col gap-2.5">
          {tier.includes.map((item, i) => (
            <li key={i} className="flex items-start gap-2.5">
              <Check className="mt-1 size-3.5 shrink-0 text-gold" aria-hidden="true" />
              <span className="display-arabic text-sm leading-relaxed text-ink-1">
                {t(item)}
              </span>
            </li>
          ))}
        </ul>
      </section>

      {/* Genuine exclusions OR comprehensive note */}
      {tier.limits.length > 0 ? (
        <section className="mt-6 border-t border-hairline pt-5">
          <h3 className="display-arabic mb-2.5 text-xs font-semibold text-ink-3">
            {ar ? "ما لا يشمله" : "Not included"}
          </h3>
          <ul className="flex flex-col gap-2">
            {tier.limits.map((item, i) => (
              <li key={i} className="flex items-start gap-2">
                <Minus className="mt-1 size-3.5 shrink-0 text-ink-3" aria-hidden="true" />
                <span className="display-arabic text-xs leading-relaxed text-ink-3">
                  {t(item)}
                </span>
              </li>
            ))}
          </ul>
        </section>
      ) : (
        <div className="mt-6 border-t border-hairline pt-5">
          <p className="display-arabic text-xs font-medium text-gold-muted">
            {ar
              ? "عضوية كاملة — تشمل جميع الأدوات والمقابلات الشهرية."
              : "All-inclusive sanctuary access — zero restrictions."}
          </p>
        </div>
      )}
    </article>
  );
}

export default PricingGrid;
