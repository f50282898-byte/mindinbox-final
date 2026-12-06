"use client";

import Image from "next/image";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useState } from "react";
import {
  ArrowUpLeft,
  ArrowUpRight,
  BookOpen,
  MessageCircle,
  NotebookPen,
} from "lucide-react";
import { ArgumentGame } from "@/components/ArgumentGame";
import { Logo } from "@/components/Logo";
import { LENSES, lensById } from "@/components/lenses/lensToken";
import { useLocale } from "@/lib/i18n";
import { AppearanceControls } from "@/components/Header";
import { InstallAppButton } from "@/components/PwaInstallProvider";
import { useTheme } from "@/components/ThemeProvider";
import { PhilosopherPortrait } from "@/components/PhilosopherPortrait";

export function UtopiaHero() {
  const router = useRouter();
  const params = useSearchParams();
  const { locale } = useLocale();
  const { theme } = useTheme();
  const ar = locale === "ar";
  const isLight = theme === "light";
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [question, setQuestion] = useState("");

  const incomingId = params.get("philosopher");
  const incomingQuestion = params.get("q");

  useEffect(() => {
    setSelectedId(lensById(incomingId)?.id ?? null);
    setQuestion(incomingQuestion ?? "");
  }, [incomingId, incomingQuestion]);

  const lens = lensById(selectedId);
  const search = new URLSearchParams();
  if (selectedId) search.set("philosopher", selectedId);
  if (question.trim()) search.set("q", question.trim());
  const target =
    "/wisdom" + (search.size ? "?" + search.toString() : "");
  const Arrow = ar ? ArrowUpLeft : ArrowUpRight;

  const practices = [
    {
      href: "/wisdom",
      icon: BookOpen,
      title: ar ? "سؤال يفتح أفقاً" : "A question. A new perspective.",
      text: ar
        ? "تأمّل أفكارك من خلال عدسة فلسفية تختارها."
        : "Explore your thoughts through a philosophical lens.",
    },
    {
      href: "/dialogue",
      icon: MessageCircle,
      title: ar ? "فكرتان في حوار" : "Two minds in conversation",
      text: ar
        ? "دع وجهتي نظر تلتقيان حول ما يشغلك."
        : "Let different perspectives meet around your question.",
    },
    {
      href: "/journal",
      icon: NotebookPen,
      title: ar ? "مساحة لما بداخلك" : "Room for your inner world",
      text: ar
        ? "اكتب يومك، راقب عاداتك، وعد إلى نفسك."
        : "Write your day, notice your habits, return to yourself.",
    },
  ];

  return (
    <div className="sanctuary-home">
      {/* Editorial Masthead */}
      <header className="home-masthead">
        <Link
          href="/"
          className="home-brand group"
          aria-label={ar ? "عقل في صندوق — الرئيسية" : "Mind in a Box — Home"}
        >
          <Logo
            size={34}
            ariaLabel={ar ? "عقل في صندوق" : "Mind in a Box"}
            priority
          />
          <span>
            {ar ? "عقل في صندوق" : "Mind in a Box"}
            <small lang="en" className="display-latin">
              A SPACE TO THINK
            </small>
          </span>
        </Link>

        <nav
          className="home-nav"
          aria-label={ar ? "التنقل الرئيسي" : "Main navigation"}
        >
          <Link href="/wisdom" className="nav-link">
            {ar ? "الحكمة" : "Wisdom"}
          </Link>
          <Link href="/dialogue" className="nav-link">
            {ar ? "الحوار" : "Dialogue"}
          </Link>
          <Link href="/journal" className="nav-link">
            {ar ? "المفكرة" : "Journal"}
          </Link>
          <Link href="/paths" className="nav-link">
            {ar ? "المسارات" : "Paths"}
          </Link>
          <Link href="/pricing" className="nav-link">
            {ar ? "العضويات" : "Membership"}
          </Link>
        </nav>

        <AppearanceControls />
      </header>

      {/* Hero Narrative Experience */}
      <section className="home-hero" aria-labelledby="home-heading">
        <div className="home-copy">
          <p className="home-eyebrow">
            <span aria-hidden="true" />
            {ar ? "مساحة هادئة. أسئلة كبيرة." : "A quieter space. Bigger questions."}
          </p>

          <h1 id="home-heading" aria-label={ar ? "عقل في صندوق" : "Mind in a Box"}>
            {ar ? (
              <>
                ابتعد عن الضجيج.
                <br />
                <em>اقترب من نفسك.</em>
              </>
            ) : (
              <>
                Less noise.
                <br />
                <em>More perspective.</em>
              </>
            )}
          </h1>

          <p className="home-intro">
            {ar
              ? "بعض الأسئلة لا تحتاج إجابة سريعة، بل مساحة للتفكير. حاور الحكمة، دوّن ما يشغلك، وانظر إلى حياتك من زاوية أخرى."
              : "Some questions need more than a quick answer. Explore philosophy, put your thoughts into words, and see your life from another angle."}
          </p>

          {/* Prompt Composer */}
          <div className="home-composer">
            <label htmlFor="hero-q">
              {ar ? "ما السؤال الذي يرافقك اليوم؟" : "What is on your mind today?"}
            </label>
            <form
              onSubmit={(event) => {
                event.preventDefault();
                router.push(target);
              }}
            >
              <textarea
                id="hero-q"
                name="question"
                rows={2}
                maxLength={400}
                value={question}
                onChange={(event) => setQuestion(event.target.value)}
                placeholder={
                  ar
                    ? "كيف أجد المعنى في يومي…"
                    : "How can I find meaning in my everyday life…"
                }
              />
              <div className="home-composer-bottom">
                <span>
                  {ar
                    ? "ابدأ بسؤال، أو اترك الفضول يقودك"
                    : "Bring a question, or simply your curiosity"}
                </span>
                <button className="home-primary" type="submit">
                  {ar ? "ابدأ التأمل" : "Start reflecting"}
                  <Arrow size={18} aria-hidden="true" />
                </button>
              </div>
            </form>
          </div>

          {/* Canonical Philosopher Lenses */}
          <fieldset
            className="home-lenses"
            aria-label={ar ? "اختر فيلسوفك" : "Choose your philosopher"}
          >
            <legend>{ar ? "اختر زاوية النظر" : "Choose your perspective"}</legend>
            {LENSES.map((item) => (
              <button
                type="button"
                key={item.id}
                aria-pressed={selectedId === item.id}
                onClick={() =>
                  setSelectedId(selectedId === item.id ? null : item.id)
                }
                className={selectedId === item.id ? "home-lens-active" : undefined}
              >
                <Image
                  src={`/images/philosophers/${item.id}${isLight ? "" : "-dark"}-160.webp`}
                  alt=""
                  width={22}
                  height={22}
                  unoptimized
                  className="home-lens-avatar"
                />
                <span>{ar ? item.nameAr : item.nameEn}</span>
              </button>
            ))}
          </fieldset>
        </div>

        {/* Editorial Sanctuary Showcase */}
        <aside
          className="home-art"
          aria-label={ar ? "مساحة للتأمل" : "A space for reflection"}
        >
          <div className="home-art-index" aria-hidden="true">
            <span>{lens ? lens.nameEn.toUpperCase() : "MI / 01"}</span>
            <span>{lens ? (ar ? lens.epithetAr : lens.nameEn) : "THE INNER WORLD"}</span>
          </div>

          <div className="home-portal">
            <div className={`home-portal-artwork ${lens ? "is-portrait" : ""}`}>
              {lens ? (
                <PhilosopherPortrait
                  id={lens.id}
                  alt={ar ? lens.nameAr : lens.nameEn}
                  size={480}
                  width={420}
                  height={420}
                  eager
                  className="home-portal-img"
                />
              ) : isLight ? (
                <picture>
                  <source
                    srcSet="/images/hero/hero-sanctuary-light-640.avif 640w, /images/hero/hero-sanctuary-light-1024.avif 1024w"
                    type="image/avif"
                    sizes="(max-width: 768px) 92vw, 480px"
                  />
                  <source
                    srcSet="/images/hero/hero-sanctuary-light-640.webp 640w, /images/hero/hero-sanctuary-light-1024.webp 1024w"
                    type="image/webp"
                    sizes="(max-width: 768px) 92vw, 480px"
                  />
                  <img
                    src="/images/hero/hero-sanctuary-light-640.webp"
                    alt={
                      ar
                        ? "مكتب التأمل الهادئ — دفتر وقلم في ضوء الصباح"
                        : "Quiet study desk — open notebook and fountain pen in morning light"
                    }
                    width={640}
                    height={480}
                    loading="eager"
                    decoding="async"
                    fetchPriority="high"
                    className="home-portal-img"
                  />
                </picture>
              ) : (
                <picture>
                  <source
                    srcSet="/images/hero/hero-sanctuary-640.avif 640w, /images/hero/hero-sanctuary-1024.avif 1024w"
                    type="image/avif"
                    sizes="(max-width: 768px) 92vw, 480px"
                  />
                  <source
                    srcSet="/images/hero/hero-sanctuary-640.webp 640w, /images/hero/hero-sanctuary-1024.webp 1024w"
                    type="image/webp"
                    sizes="(max-width: 768px) 92vw, 480px"
                  />
                  <img
                    src="/images/hero/hero-sanctuary-640.webp"
                    alt={
                      ar
                        ? "مكتب التأمل الهادئ — دفتر وقلم في سكون الليل"
                        : "Quiet study desk — open notebook and fountain pen at night"
                    }
                    width={640}
                    height={480}
                    loading="eager"
                    decoding="async"
                    fetchPriority="high"
                    className="home-portal-img"
                  />
                </picture>
              )}
            </div>
          </div>

          <div className="home-art-caption" aria-live="polite">
            <span className="home-eyebrow">
              {lens
                ? ar
                  ? lens.nameAr
                  : lens.nameEn
                : ar
                ? "لحظة خارج الضجيج"
                : "A moment beyond the noise"}
            </span>
            <p>
              {ar
                ? (lens?.lineAr ?? "رسائل فلسفية مكتوبة بروح حكماء التاريخ، ومفكرة تحفظ أسئلتك بعيداً عن صخب الشبكات.")
                : "Philosophical letters in timeless voices, paired with a private journal and live member dialogues."}
            </p>
            {ar && lens?.lineIsQuote && <small>{lens.attributionAr}</small>}
            <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-hairline pt-3.5 text-xs text-ink-3">
              <span>
                {ar
                  ? "ستة فلاسفة · حوار ومناظرة · دائرة أعضاء"
                  : "Six sages · Deep debate · Private circle"}
              </span>
              <Link
                href={lens ? `/wisdom?philosopher=${lens.id}` : "/pricing"}
                className="font-semibold text-gold-light hover:underline underline-offset-4"
              >
                {lens
                  ? ar
                    ? `حاور ${lens.nameAr}`
                    : `Speak with ${lens.nameEn}`
                  : ar
                  ? "تعرّف على العضويات"
                  : "Explore membership"}
              </Link>
            </div>
          </div>
        </aside>
      </section>

      {/* Hairline Divider */}
      <div className="home-section-rule" aria-hidden="true" />

      {/* Three Practices Section */}
      <section
        className="home-practices"
        aria-label={ar ? "مسارات التأمل" : "Ways to reflect"}
      >
        {practices.map((item, i) => (
          <Link
            href={item.href}
            key={item.href}
            className="home-practice group"
          >
            <span className="home-practice-number">0{i + 1}</span>
            <item.icon size={23} strokeWidth={1.4} aria-hidden="true" />
            <div>
              <h2>{item.title}</h2>
              <p>{item.text}</p>
            </div>
            <Arrow size={18} aria-hidden="true" className="practice-arrow" />
          </Link>
        ))}
      </section>

      {/* Hairline Divider */}
      <div className="home-section-rule" aria-hidden="true" />

      {/* Connected Sanctuary Ecosystem */}
      <section
        className="home-ecosystem"
        aria-labelledby="ecosystem-heading"
      >
        <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
          <div className="max-w-xl">
            <p className="home-eyebrow">
              {ar ? "منظومة مترابطة متكاملة" : "CONNECTED SANCTUARY ECOSYSTEM"}
            </p>
            <h2 id="ecosystem-heading" className="display-arabic mt-2 text-2xl sm:text-3xl font-bold text-ink-1">
              {ar
                ? "كل خدمة داخل الملاذ تغذّي الأخرى"
                : "Every tool inside the sanctuary feeds the rest"}
            </h2>
            <p className="display-arabic mt-2 text-sm leading-relaxed text-ink-2">
              {ar
                ? "حوار الفلاسفة، المناظرات، المفكرة الخاصة، المتتبع اليومي، والأقوال الموثّقة متصلة بالذكاء الاصطناعي في تدفّق واحد."
                : "Dialogue, debates, journal, daily tracker, verified quotes, and member library work together in one calm workflow."}
            </p>
          </div>
          <InstallAppButton />
        </div>

        <div className="home-ecosystem-grid">
          {[
            {
              href: "/wisdom",
              tag: ar ? "٠١ · الحوار المباشر" : "01 · AI DIALOGUE",
              title: ar ? "ستة فلاسفة بروح العصر الحديث" : "Six contemporary philosopher voices",
              desc: ar
                ? "يتحدث الفيلسوف بلهجتك وثقافة عصرنا اليوم في محادثات مستقلة تحفظ سياقك وتفهم قلقك المعاصر."
                : "Each philosopher mirrors your language and addresses modern life with living insight across multiple threads.",
            },
            {
              href: "/dialogue",
              tag: ar ? "٠٢ · المناظرة الثلاثية" : "02 · DIALOGUE",
              title: ar ? "عقلان مختلفان حول قرارك" : "Two opposing minds on your question",
              desc: ar
                ? "اختر فيلسوفين يتناظران أمامك في ثلاث جولات متتابعة، مع خلاصة محايدة توضّح موضع الخلاف والاتفاق."
                : "Watch two thinkers debate across three rounds followed by an impartial synthesis.",
            },
            {
              href: "/journal",
              tag: ar ? "٠٣ · استوديو الكتابة" : "03 · JOURNAL",
              title: ar ? "مفكرة خاصة بقوالب فلسفية" : "Private writing studio with templates",
              desc: ar
                ? "اكتب في الوضعين الصباحي والليلي باستخدام قوالب رواقية وتأملية، وأرسل أي ملاحظة بضغطة واحدة إلى الحكيم."
                : "Reflect using morning/evening templates and send any entry directly to a philosopher for discussion.",
            },
            {
              href: "/tracker",
              tag: ar ? "٠٤ · التحليل اليومي" : "04 · DAILY BRIEF",
              title: ar ? "متتبع الوعي وقراءة الفيلسوف اليومية" : "Daily habits & AI pattern reading",
              desc: ar
                ? "سجّل عاداتك وأفكارك ليقرأ الذكاء الاصطناعي الأسبوعي نمطك الخفي ونقطة قوتك في تقرير فلسفي شخصي."
                : "Log your habits and reflections and receive an AI philosophical reading across your tracker and consented journal.",
            },
            {
              href: "/quotes",
              tag: ar ? "٠٥ · الأرشيف الموثّق" : "05 · QUOTES",
              title: ar ? "اقتباسات محققة المصادر وبطاقات" : "Verified primary-source quotes",
              desc: ar
                ? "تصفّح أقوالاً موثّقة بالمصدر الأصلي والترجمة، وناقش أي قول مباشرة مع صاحبه أو حمّله كبطاقة."
                : "Explore cited classical passages, discuss any quote live, or export refined keepsake cards.",
            },
            {
              href: "/pricing",
              tag: ar ? "٠٦ · العضويات والمحراب" : "06 · MEMBERSHIP",
              title: ar ? "مكتبة الكتب والمقابلات الشهرية" : "Books library & monthly live sessions",
              desc: ar
                ? "عضويات واضحة بالدولار الأمريكي تفتح الكتب والمختارات الفلسفية، التحليل اليومي، ودائرة المحراب الشهرية."
                : "Transparent USD tiers unlocking our curated book library, daily AI briefs, and monthly live interviews.",
            },
          ].map((card) => (
            <Link key={card.href} href={card.href} className="home-eco-card group">
              <small className="display-latin">{card.tag}</small>
              <h3>{card.title}</h3>
              <p>{card.desc}</p>
            </Link>
          ))}
        </div>
      </section>

      {/* Hairline Divider */}
      <div className="home-section-rule" aria-hidden="true" />

      {/* Reading Table Section */}
      <section className="reading-table" aria-labelledby="reading-table-title">
        <div className="reading-heading">
          <p className="home-eyebrow">
            {ar
              ? "من دفتر المحرّر · العدد الأول"
              : "From the editor’s notebook · Issue 01"}
          </p>
          <h2 id="reading-table-title">
            {ar ? "تمرين في فنّ الاختيار" : "A practice in choosing"}
          </h2>
          <p>
            {ar
              ? "خذ قراراً صغيراً من يومك واقرأه بثلاث طرق. اختر بطاقة لتبدأ، ويمكنك تعديل السؤال قبل إرساله."
              : "Take one small decision from today and look at it three ways. Choose a card, then make the question your own."}
          </p>
        </div>

        <div className="reading-cards">
          {[
            [
              ar ? "سمِّ ما تملك" : "Name your agency",
              ar
                ? "أي جزء من قراري أستطيع تغييره اليوم؟"
                : "Which part of my decision can I change today?",
            ],
            [
              ar ? "اختبر افتراضك" : "Test an assumption",
              ar
                ? "ما الدليل الذي قد يجعلني أغيّر رأيي في هذا القرار؟"
                : "What evidence would change my mind about this decision?",
            ],
            [
              ar ? "اكتب لصديق" : "Write to a friend",
              ar
                ? "ماذا سأقول لصديق يواجه القرار نفسه، ولماذا؟"
                : "What would I tell a friend facing this choice, and why?",
            ],
          ].map(([title, prompt], index) => (
            <button
              type="button"
              key={title}
              onClick={() => {
                setQuestion(prompt);
                document.getElementById("hero-q")?.focus();
              }}
              className="group"
            >
              <small aria-hidden="true" className="display-latin">
                0{index + 1} / 03
              </small>
              <strong>{title}</strong>
              <span>{prompt}</span>
            </button>
          ))}
        </div>
      </section>

      {/* Hairline Divider */}
      <div className="home-section-rule" aria-hidden="true" />

      {/* Argument Lab */}
      <ArgumentGame ar={ar} />

      {/* Hairline Divider */}
      <div className="home-section-rule" aria-hidden="true" />

      {/* Film Screenings / Member Cinema */}
      <details className="portrait-screening">
        <summary>
          <span>
            {ar ? "معرض الوجوه · فيلمان قصيران" : "Portrait gallery · Two short films"}
          </span>
        </summary>
        <div className="portrait-films">
          {[
            {
              id: "questions",
              poster: "plato",
              title: ar ? "بين السؤال والحكاية" : "Between question and fable",
              names: ar ? "أفلاطون وإيسوب" : "Plato and Aesop",
            },
            {
              id: "inner-life",
              poster: "rumi",
              title: ar ? "وجهان للحياة الداخلية" : "Two views of the inner life",
              names: ar ? "الرومي ودوستويفسكي" : "Rumi and Dostoevsky",
            },
          ].map((film) => (
            <figure key={film.id}>
              <video
                controls
                playsInline
                preload="none"
                width="640"
                height="428"
                aria-label={film.title}
                poster={`/images/philosophers/${film.poster}${isLight ? "" : "-dark"}-480.webp`}
              >
                <source src={`/media/${film.id}.webm`} type="video/webm" />
              </video>
              <figcaption>
                <strong>{film.title}</strong>
                <span>{film.names}</span>
              </figcaption>
            </figure>
          ))}
        </div>
      </details>

      {/* Home Footer */}
      <footer className="home-footer">
        <span>
          {ar
            ? "عقل في صندوق — مساحة للتفكير، على مهل."
            : "Mind in a Box — space to think, at your own pace."}
        </span>
        <Link href="/pricing">{ar ? "العضويات" : "Membership"}</Link>
        <Link href="/refund">{ar ? "الاسترداد" : "Refund policy"}</Link>
        <Link href="/privacy">{ar ? "خصوصيتك" : "Your privacy"}</Link>
        <Link href="/terms">{ar ? "الشروط" : "Terms"}</Link>
      </footer>
    </div>
  );
}

export default UtopiaHero;
