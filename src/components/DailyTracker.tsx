"use client";

import { AnimatePresence, motion } from "framer-motion";
import { MessageCircle, Plus, Trash2 } from "lucide-react";
import { useMemo, useState, type FormEvent } from "react";
import Link from "next/link";
import { deleteDoc, doc } from "firebase/firestore";
import { DailyPhilosopherBrief } from "@/components/DailyPhilosopherBrief";
import { db, paths } from "@/lib/firebase";
import {
  FirebaseRequired,
  useFirebaseNotice,
} from "@/lib/firebase/FirebaseRequired";
import { useSession, useTrackerEntries, writeEntry } from "@/lib/session";
import { useAppStore, type EntryKind } from "@/lib/store";
import { TIER_DEFINITIONS, tierSatisfies, type Tier } from "@/lib/tiers";

const KINDS: Array<{ id: EntryKind; label: string; hint: string }> = [
  { id: "habit", label: "عادة", hint: "ما العادة التي غرستها أو راقبتها اليوم؟" },
  { id: "thought", label: "فكرة", hint: "ما الفكرة التي تشغل بالك الآن؟" },
  { id: "time", label: "وقت", hint: "أين ذهبت ساعتك الأثمن اليوم؟" },
];

const DAY_LABELS = [
  "الأحد",
  "الاثنين",
  "الثلاثاء",
  "الأربعاء",
  "الخميس",
  "الجمعة",
  "السبت",
];

function lastSevenDays(now: number): number[] {
  const days: number[] = [];
  for (let offset = 6; offset >= 0; offset -= 1) {
    const d = new Date(now);
    d.setDate(d.getDate() - offset);
    d.setHours(0, 0, 0, 0);
    days.push(d.getTime());
  }
  return days;
}

function entryLimitFor(tier: Tier): number | null {
  return TIER_DEFINITIONS[tier].trackerEntries;
}

/**
 * Daily Tracker connected directly with Daily AI Philosopher Analysis.
 */
export function DailyTracker() {
  useFirebaseNotice("/tracker");

  const { state } = useSession();
  const tier = useAppStore((s) => s.tier);
  const entries = useAppStore((s) => s.entries);
  const removeEntry = useAppStore((s) => s.removeEntry);
  const uid = useAppStore((s) => s.uid);

  const { error, syncing } = useTrackerEntries(Boolean(uid));

  const [kind, setKind] = useState<EntryKind>("thought");
  const [text, setText] = useState("");
  const [saving, setSaving] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);

  const limit = entryLimitFor(tier);
  const unlocked = tierSatisfies(tier, "oracle");
  const days = useMemo(() => lastSevenDays(Date.now()), []);

  const buckets = useMemo(
    () =>
      days.map((dayStart) => {
        const next = new Date(dayStart);
        next.setDate(next.getDate() + 1);
        const count = entries.filter((e) => {
          const t = new Date(e.createdAt);
          return t.getTime() >= dayStart && t.getTime() < next.getTime();
        }).length;
        return { dayStart, count, label: DAY_LABELS[new Date(dayStart).getDay()] };
      }),
    [days, entries]
  );

  const breakdown = useMemo(() => {
    const counts: Record<EntryKind, number> = { habit: 0, thought: 0, time: 0 };
    for (const e of entries) {
      counts[e.kind] = (counts[e.kind] ?? 0) + 1;
    }
    const maxCat = Math.max(1, counts.habit, counts.thought, counts.time);
    return { counts, maxCat };
  }, [entries]);

  const peak = Math.max(1, ...buckets.map((b) => b.count));
  const total = buckets.reduce((sum, b) => sum + b.count, 0);
  const streak = useMemo(() => {
    let count = 0;
    for (let i = buckets.length - 1; i >= 0; i -= 1) {
      if (buckets[i].count > 0) count += 1;
      else break;
    }
    return count;
  }, [buckets]);

  const todayCount = buckets[buckets.length - 1]?.count ?? 0;

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    const trimmed = text.trim();
    if (!trimmed || saving) return;

    if (limit !== null && todayCount >= limit) {
      setNotice(
        tier === "free"
          ? `بلغت حدّ اليوم في المستوى المجاني (${limit}). العضوية تفتح تتبّعاً غير محدود وتحليلاً يومياً.`
          : "بلغت حدّ الإدخالات لهذا اليوم."
      );
      return;
    }

    setSaving(true);
    setNotice(null);
    const synced = await writeEntry(kind, trimmed);
    setText("");
    if (!synced) setNotice("حُفظ محلياً وسيُزامَن عند عودة الاتصال.");
    setSaving(false);
  };

  const remove = async (id: string) => {
    removeEntry(id);
    if (!uid || !db) return;
    if (id.length === 20) {
      try {
        await deleteDoc(doc(db, `${paths.userEntries(uid)}/${id}`));
      } catch {
        setNotice("تعذّر الحذف من الخادم.");
      }
    }
  };

  if (state === "loading") {
    return (
      <div className="mx-auto w-full max-w-4xl px-5 py-10 sm:py-14">
        <div className="panel h-56 animate-pulse" />
        <div className="panel mt-6 h-64 animate-pulse" />
        <span className="sr-only">جارٍ التحقق من الجلسة…</span>
      </div>
    );
  }

  if (state === "unavailable") {
    return (
      <FirebaseRequired title="متتبع الوعي">
        <p>المتتبع غير متاح الآن. ما حفظته سابقاً لن يتأثر.</p>
      </FirebaseRequired>
    );
  }

  return (
    <div className="mx-auto w-full max-w-5xl space-y-8 px-4 py-10 sm:px-6 sm:py-14">
      <header className="text-center">
        <p className="display-latin text-[11px] tracking-[0.26em] text-gold-muted uppercase">
          AWARENESS TRACKER · DAILY HABITS
        </p>
        <h1 className="gold-text-glow display-arabic mt-1.5 text-3xl font-bold text-ink-1 sm:text-4xl">
          متتبع الوعي اليومي
        </h1>
        <p className="display-arabic mt-3 text-sm text-ink-2">
          راقب عاداتك وأفكارك ومجرى وقتك يوماً بيوم، ودع الفيلسوف يقرأ لك الخيط الجامع بينها
        </p>
      </header>

      {/* Connected Daily AI Philosopher Brief */}
      <DailyPhilosopherBrief source="tracker" />

      {/* Weekly Chart + Category Distribution */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        <section className="panel p-6 sm:p-7 lg:col-span-2">
          <div className="mb-6 flex flex-wrap items-center justify-between gap-4">
            <div>
              <p className="text-xs text-ink-3">إجمالي الأسبوع</p>
              <p className="display-arabic mt-1 text-xl font-bold text-gold-light">
                {total} إدخال
              </p>
            </div>
            <div className="flex items-center gap-5 text-xs text-ink-2">
              <Stat label="سلسلة" value={`${streak} يوم`} />
              <Stat label="ذروة" value={`${peak} / يوم`} />
              {!unlocked && <Stat label="حدّ اليوم" value={`${todayCount} / ${limit}`} />}
            </div>
          </div>

          <div
            className="flex h-40 items-end gap-2 sm:gap-3"
            role="img"
            aria-label={`توزيع الإدخالات على آخر سبعة أيام، المجموع ${total}`}
          >
            {buckets.map((bucket, index) => {
              const ratio = bucket.count / peak;
              const isToday = index === buckets.length - 1;
              return (
                <div
                  key={bucket.dayStart}
                  className="flex h-full flex-1 flex-col justify-end gap-2"
                >
                  <motion.div
                    initial={{ height: 0 }}
                    animate={{ height: `${Math.max(4, ratio * 100)}%` }}
                    transition={{
                      duration: 0.7,
                      delay: index * 0.06,
                      ease: [0.22, 1, 0.36, 1],
                    }}
                    className={`w-full rounded-t-md ${
                      isToday
                        ? "bg-gradient-to-t from-gold-dark/45 to-gold-light shadow-[0_0_14px_rgba(212,175,55,0.45)]"
                        : "bg-gradient-to-t from-gold-dark/20 to-gold/75"
                    }`}
                  />
                  <span
                    className={`text-center text-[11px] font-medium ${
                      isToday ? "text-gold-light" : "text-ink-3"
                    }`}
                  >
                    {bucket.label}
                  </span>
                </div>
              );
            })}
          </div>
        </section>

        <section className="panel flex flex-col justify-between p-6 sm:p-7">
          <div>
            <h2 className="display-arabic text-base font-bold text-ink-1">توازن الانتباه</h2>
            <p className="mt-1 text-xs text-ink-3">توزيع سجلاتك بين العادة والفكرة والوقت</p>
          </div>
          <div className="mt-5 space-y-4">
            {KINDS.map((k) => {
              const val = breakdown.counts[k.id];
              const pct = Math.round((val / breakdown.maxCat) * 100);
              return (
                <div key={k.id}>
                  <div className="mb-1.5 flex items-center justify-between text-xs">
                    <span className="font-medium text-ink-1">{k.label}</span>
                    <span className="text-ink-3">{val}</span>
                  </div>
                  <div className="h-2 overflow-hidden rounded-full bg-surface-1 border border-hairline">
                    <div
                      className="h-full rounded-full bg-gold transition-all duration-500"
                      style={{ width: `${Math.max(val > 0 ? 8 : 0, pct)}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
          <Link
            href="/journal"
            className="mt-5 inline-flex items-center justify-center rounded-full border border-hairline bg-surface-1 px-4 py-2.5 text-xs font-medium text-ink-1 hover:border-gold/45"
          >
            افتح المفكرة الفلسفية
          </Link>
        </section>
      </div>

      {/* Composer */}
      <section className="panel p-6 sm:p-8">
        <div className="mb-5 flex flex-wrap gap-2">
          {KINDS.map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => setKind(item.id)}
              aria-pressed={kind === item.id}
              className={`chip ${kind === item.id ? "chip-active" : ""}`}
            >
              {item.label}
            </button>
          ))}
        </div>

        <form onSubmit={submit} className="space-y-4">
          <label htmlFor="tracker-input" className="sr-only">
            {KINDS.find((k) => k.id === kind)?.hint}
          </label>
          <textarea
            id="tracker-input"
            rows={3}
            maxLength={500}
            value={text}
            onChange={(event) => setText(event.target.value)}
            placeholder={KINDS.find((k) => k.id === kind)?.hint ?? ""}
            className="field resize-none"
          />

          <div className="flex items-center justify-between gap-4">
            <span className="text-[11px] text-ink-3">{text.length} / 500</span>
            <button
              type="submit"
              disabled={!text.trim() || saving}
              className="btn-gold px-7 py-3 disabled:opacity-45"
            >
              <span>
                <Plus className="me-1 inline size-4" />
                {saving ? "جارٍ الحفظ…" : "سجّل الآن"}
              </span>
            </button>
          </div>
        </form>

        {notice && <p className="mt-4 text-xs text-gold-light">{notice}</p>}
        {error && (
          <p role="alert" className="mt-4 text-xs text-gold-light">
            {error}
          </p>
        )}
        {syncing && <p className="mt-4 text-xs text-ink-3">جارٍ المزامنة…</p>}
      </section>

      {/* Feed */}
      <section className="space-y-3">
        <AnimatePresence initial={false}>
          {entries.slice(0, 40).map((entry) => (
            <motion.article
              key={entry.id}
              layout
              initial={{ opacity: 0, y: -8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, x: -20 }}
              className="panel-inset group flex flex-wrap items-start justify-between gap-4 p-4"
            >
              <div className="min-w-0 flex-1">
                <div className="mb-1.5 flex items-center gap-2">
                  <span className="chip px-2.5 py-0.5 text-[10px]">
                    {KINDS.find((k) => k.id === entry.kind)?.label ?? entry.kind}
                  </span>
                  <time
                    dateTime={new Date(entry.createdAt).toISOString()}
                    className="text-[10px] text-ink-3"
                  >
                    {new Date(entry.createdAt).toLocaleString("ar-EG", {
                      day: "numeric",
                      month: "short",
                      hour: "2-digit",
                      minute: "2-digit",
                    })}
                  </time>
                </div>
                <p className="whitespace-pre-wrap break-words text-sm leading-relaxed text-ink-1">
                  {entry.text}
                </p>
              </div>

              <div className="flex items-center gap-1.5">
                <Link
                  href={`/wisdom?q=${encodeURIComponent(
                    `سجلتُ اليوم في متتبع الوعي: «${entry.text.slice(0, 260)}». كيف تقرأ هذا من زاويتك الفلسفية؟`
                  )}`}
                  aria-label="ناقش مع فيلسوف"
                  className="inline-flex min-h-[36px] items-center gap-1 rounded-full border border-gold/30 bg-surface-solid px-3 py-1 text-[11px] font-medium text-gold-light hover:border-gold/60"
                >
                  <MessageCircle className="size-3.5" aria-hidden="true" />
                  <span>ناقش</span>
                </Link>
                <button
                  type="button"
                  onClick={() => void remove(entry.id)}
                  aria-label="حذف الإدخال"
                  className="flex min-h-[36px] min-w-[36px] shrink-0 items-center justify-center rounded-full border border-hairline text-ink-3 transition-colors hover:border-rose-500/40 hover:text-ink-1"
                >
                  <Trash2 className="size-3.5" />
                </button>
              </div>
            </motion.article>
          ))}
        </AnimatePresence>

        {entries.length === 0 && (
          <p className="display-arabic py-8 text-center text-sm text-ink-3">
            لا توجد سجلات بعد. أول ملاحظة تكتبها هنا تفتح أمامك القراءة الفلسفية اليومية.
          </p>
        )}
      </section>
    </div>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <p className="text-[10px] text-ink-3">{label}</p>
      <p className="display-arabic mt-0.5 text-sm font-semibold text-gold-light">{value}</p>
    </div>
  );
}
