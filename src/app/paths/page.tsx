export const runtime = 'edge';

import type { Metadata } from "next";
import Link from "next/link";
import { ArtLayer } from "@/components/art/ArtLayer";
import { absoluteUrl } from "@/lib/seo";
import { FALLBACK_SITE_CONFIG } from "@/lib/site-config";


export const metadata: Metadata = {
  title: "المسارات",
  description: "المسارات الثلاثة: الزائر، العرّاف، المحراب — وما يفتحه كل مسار.",
  alternates: { canonical: "/paths", languages: { ar: "/paths", en: "/paths" } },
  openGraph: {
    title: "المسارات | عقل في صندوق",
    description: "المسارات الثلاثة، وما يفتحه كل مسار.",
    url: absoluteUrl("/paths"),
  },
};

/** Deep pages that live under a path but are not in the top-level nav. */
const DEEP_LINKS = [
  {
    tiers: ["oracle", "sanctum"] as const,
    href: "/oracle",
    ar: "العرّاف",
    en: "The Oracle",
    bodyAr: "مكتبة الكتب والمقالات الفلسفية المختارة لتُقرأ على مهل.",
    bodyEn: "Curated philosophical books and essays to read slowly.",
  },
  {
    tiers: ["sanctum"] as const,
    href: "/sanctum",
    ar: "المحراب",
    en: "The Sanctum",
    bodyAr: "الدائرة الفلسفية الخاصة، والمقابلات الشهرية المباشرة، والتأمل العميق.",
    bodyEn: "The private circle, monthly live sessions, and deep reflection.",
  },
];

export default function PathsPage() {
  /*
    `astrolabe` is this surface's declared artwork — `art-manifest.json` names it
    `surface: "paths"` — built and shipped but never placed. A page that maps
    choices onto a 21:9 horizon is exactly what an astrolabe is for.
  */
  return (
    <div className="relative">
      <ArtLayer id="astrolabe" />
      <div className="relative mx-auto w-full max-w-6xl px-5 py-10 sm:py-14">
      <header className="mb-10 max-w-2xl">
        <p className="display-latin text-[11px] tracking-[0.26em] text-gold-muted uppercase">
          SANCTUARY PATHS
        </p>
        <h1 className="display-arabic mt-1.5 text-3xl font-bold leading-tight text-ink-1 sm:text-4xl">
          المسارات
        </h1>
        <p className="display-arabic mt-3 leading-relaxed text-ink-2">
          ثلاثة مسارات، كل واحد يفتح باباً ويغلق غيره. لا يوجد مسار أعلى من غيره — يوجد فقط
          ما يناسبك الآن.
        </p>
      </header>

      <ol className="grid grid-cols-1 gap-5 md:grid-cols-3">
        {FALLBACK_SITE_CONFIG.pricing.map((tier, i) => {
          const deep = DEEP_LINKS.filter((d) => (d.tiers as readonly string[]).includes(tier.id));
          return (
            <li key={tier.id} className="flex">
              <article className={`glass flex w-full flex-col rounded-3xl p-6 sm:p-7 ${tier.highlighted ? "gold-frame" : ""}`}>
                <div className="flex items-baseline justify-between gap-2">
                  <div className="flex items-baseline gap-2.5">
                    <span className="display-latin text-xs tracking-[0.25em] text-ink-3">
                      {String(i + 1).padStart(2, "0")}
                    </span>
                    <h2 className="display-arabic text-2xl font-bold text-ink-1">
                      {tier.name.ar}
                    </h2>
                  </div>
                  <span className="display-latin text-xs tracking-wider text-ink-3 uppercase">{tier.latin}</span>
                </div>

                <p className="display-arabic mt-3 text-sm leading-relaxed text-ink-2">
                  {tier.tagline.ar}
                </p>

                <ul className="mt-5 flex flex-1 flex-col gap-2 border-t border-hairline pt-4">
                  {tier.includes.map((f, j) => (
                    <li
                      key={j}
                      className="display-arabic text-sm leading-relaxed text-ink-2"
                    >
                      · {f.ar}
                    </li>
                  ))}
                </ul>

                <div className="mt-6 flex flex-col gap-3 pt-4 border-t border-hairline">
                  <Link
                    href={tier.href}
                    className={`inline-flex w-full items-center justify-center rounded-full px-5 py-3 text-sm font-semibold ${
                      tier.highlighted ? "btn-gold" : "btn-ghost"
                    }`}
                  >
                    {tier.cta.ar}
                  </Link>
                  {deep.length > 0 && (
                    <div className="flex flex-wrap items-center justify-center gap-4 pt-1">
                      {deep.map((d) => (
                        <Link
                          key={d.href}
                          href={d.href}
                          className="text-xs text-gold-muted underline-offset-4 hover:text-gold-light hover:underline"
                        >
                          {d.ar}
                          <span className="display-latin mx-1.5 text-[10px] text-ink-3">
                            {d.en}
                          </span>
                        </Link>
                      ))}
                    </div>
                  )}
                </div>
              </article>
            </li>
          );
        })}
      </ol>

      <p className="mt-10 text-sm leading-relaxed text-ink-2">
        <Link href="/pricing" className="text-gold-light underline underline-offset-4 hover:text-gold">
          مقارنة تفصيلية بين المستويات
        </Link>
      </p>
      </div>
    </div>
  );
}
