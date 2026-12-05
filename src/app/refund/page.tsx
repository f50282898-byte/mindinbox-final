export const runtime = "edge";

import type { Metadata } from "next";
import Link from "next/link";
import { absoluteUrl } from "@/lib/seo";

export const metadata: Metadata = {
  title: "سياسة الاسترداد والإلغاء",
  description:
    "سياسة واضحة وعادلة لاسترداد المدفوعات وإلغاء الاشتراكات في عقل في صندوق خلال ١٤ يوماً.",
  alternates: { canonical: "/refund", languages: { ar: "/refund", en: "/refund" } },
  openGraph: {
    title: "سياسة الاسترداد والإلغاء | عقل في صندوق",
    description: "ضمان استرداد كامل خلال ١٤ يوماً وإلغاء مرن في أي وقت.",
    url: absoluteUrl("/refund"),
  },
};

export default function RefundPolicyPage() {
  return (
    <div className="mx-auto w-full max-w-3xl px-5 py-12 sm:py-16">
      <header className="mb-10 border-b border-hairline pb-8">
        <p className="display-latin text-[11px] tracking-[0.26em] text-gold-muted uppercase">
          REFUND &amp; CANCELLATION POLICY
        </p>
        <h1 className="display-arabic mt-2 text-3xl font-bold text-ink-1 sm:text-4xl">
          سياسة الاسترداد والإلغاء
        </h1>
        <p className="display-arabic mt-3 text-sm leading-relaxed text-ink-2">
          نؤمن بأن البقاء في الملاذ الفلسفي يجب أن يكون عن قناعة تامة، لا عن التزام مفروض.
        </p>
      </header>

      <div className="space-y-8">
        <section className="glass rounded-2xl p-6 sm:p-7">
          <h2 className="display-arabic text-xl font-bold text-gold-light">
            ١. ضمان الاسترداد الكامل خلال ١٤ يوماً
          </h2>
          <p className="display-arabic mt-3 text-sm leading-loose text-ink-2">
            إذا اشتركت في باقة العرّاف أو المحراب (الشهرية أو السنوية) وشعرت أن التجربة لا
            تناسبك، يحق لك طلب استرداد كامل المبلغ المدفوع خلال أربعة عشر يوماً من تاريخ الفاتورة
            الأولى دون أي أسئلة أو شروط معقّدة.
          </p>
          <p className="mt-4 border-t border-hairline pt-4 text-xs leading-relaxed text-ink-3" dir="ltr" lang="en">
            14-Day Money-Back Guarantee: You may request a full refund within 14 calendar days of
            your initial Oracle or Sanctum subscription charge, no questions asked.
          </p>
        </section>

        <section className="glass rounded-2xl p-6 sm:p-7">
          <h2 className="display-arabic text-xl font-bold text-gold-light">
            ٢. إلغاء الاشتراك في أي وقت
          </h2>
          <p className="display-arabic mt-3 text-sm leading-loose text-ink-2">
            يمكنك إلغاء تجديد اشتراكك في أي لحظة قبل تاريخ الاستحقاق التالي من صفحة حسابك أو عبر
            مراسلتنا. عند الإلغاء، تبقى صلاحيات عضويتك فعّالة حتى نهاية الفترة المدفوعة، ولن يتم
            خصم أي رسوم مستقبلية أو رسوم إلغاء.
          </p>
          <p className="mt-4 border-t border-hairline pt-4 text-xs leading-relaxed text-ink-3" dir="ltr" lang="en">
            Cancel Anytime: Subscriptions can be cancelled before the next billing date with zero
            cancellation penalties. Access continues through the end of the current paid period.
          </p>
        </section>

        <section className="glass rounded-2xl p-6 sm:p-7">
          <h2 className="display-arabic text-xl font-bold text-gold-light">
            ٣. آلية المعالجة والجهة المصرّفة للفواتير
          </h2>
          <p className="display-arabic mt-3 text-sm leading-loose text-ink-2">
            تُعالج جميع المدفوعات والفواتير والضرائب الدولية بأمان عبر شريك الدفع المعتمد لدينا
            (<span lang="en" dir="ltr">Dodo Payments</span>) بصفته التاجر المسجّل. لطلب استرداد،
            أرسل بريداً إلكترونياً من نفس عنوان حسابك إلى البريد المخصّص أدناه مع رقم الفاتورة،
            وستتم معالجة الاسترداد إلى وسيلة الدفع الأصلية خلال ٣ إلى ٥ أيام عمل.
          </p>
          <p className="mt-4 text-sm font-semibold text-ink-1" dir="ltr" lang="en">
            Support &amp; Refunds: mindinbox2@gmail.com
          </p>
          <p className="mt-2 text-xs leading-relaxed text-ink-3" dir="ltr" lang="en">
            Billing and tax compliance are handled securely by Dodo Payments (Merchant of Record).
            Approved refunds are returned to the original payment method within 3–5 business days.
          </p>
        </section>

        <div className="flex flex-wrap items-center justify-between gap-4 border-t border-hairline pt-6">
          <Link href="/pricing" className="btn-gold px-6 py-3 text-sm font-semibold">
            العودة إلى العضويات
          </Link>
          <div className="flex items-center gap-4 text-xs text-ink-3">
            <Link href="/terms" className="hover:text-gold-light">
              الشروط والأحكام
            </Link>
            <Link href="/privacy" className="hover:text-gold-light">
              سياسة الخصوصية
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}
