"use client";

import { useCallback, useEffect, useId, useMemo, useRef, useState } from "react";
import Link from "next/link";
import {
  ArrowRight,
  BookOpen,
  Download,
  ImagePlus,
  MessageCircle,
  Pin,
  Plus,
  Search,
  Sparkles,
  Trash2,
} from "lucide-react";
import { DailyPhilosopherBrief } from "@/components/DailyPhilosopherBrief";
import { AiConsentSwitch } from "@/components/journal/AiConsentSwitch";
import {
  CATEGORY_LABELS,
  COLOR_LABELS,
} from "@/components/journal/design-tokens";
import { useJournal } from "@/lib/journal/store";
import { type Note, type NoteCategory, type NoteColor } from "@/lib/journal/types";
import { useSession } from "@/lib/session";

type StudioMode = "write" | "brief" | "privacy";

const COLOR_DOT: Record<NoteColor, string> = {
  amber: "bg-amber-500",
  emerald: "bg-emerald-500",
  rose: "bg-rose-500",
  indigo: "bg-indigo-500",
  slate: "bg-slate-400",
};

const STARTER_TEMPLATES: Array<{
  title: string;
  subtitle: string;
  category: NoteCategory;
  color: NoteColor;
  content: string;
}> = [
  {
    title: "تأمل الصباح الرواقي",
    subtitle: "افصل بين ما تملكه اليوم وما يخرج عن يدك.",
    category: "philosophical",
    color: "amber",
    content:
      "ما الأمر الوحيد الذي أملكه اليوم بالكامل؟\n\nوما القلق الذي يستنزفني رغم أنه خارج سيطرتي؟\n\nما الفضيلة التي أريد أن أحافظ عليها في تعاملاتي اليوم؟\n",
  },
  {
    title: "مراجعة المساء الهادئة",
    subtitle: "لحظة صدق وجيزة قبل أن يطوي اليوم صفحته.",
    category: "habits",
    color: "emerald",
    content:
      "أفضل لحظة صدق عشتها اليوم:\n\nأمر تسرّعتُ فيه وأريد أن أتعلم منه:\n\nكيف أختم يومي بسلام داخلي؟\n",
  },
  {
    title: "تفكيك قرار مصيري",
    subtitle: "ضع الخيارات على الورق بعيداً عن الاندفاع.",
    category: "goals",
    color: "indigo",
    content:
      "القرار الذي يواجهني الآن:\n\nأسوأ ما قد يحدث وكيف أتعامل معه:\n\nما النصيحة التي سأقدمها لصديق في الموقف نفسه؟\n",
  },
];

async function compressImage(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    const url = URL.createObjectURL(file);
    img.onload = () => {
      URL.revokeObjectURL(url);
      const MAX = 1200;
      let { width, height } = img;
      if (width > MAX || height > MAX) {
        const scale = Math.min(MAX / width, MAX / height);
        width *= scale;
        height *= scale;
      }
      const canvas = document.createElement("canvas");
      canvas.width = width;
      canvas.height = height;
      const ctx = canvas.getContext("2d");
      if (!ctx) return reject(new Error("canvas context unavailable"));
      ctx.drawImage(img, 0, 0, width, height);
      resolve(canvas.toDataURL("image/jpeg", 0.82));
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error("failed to load image"));
    };
    img.src = url;
  });
}

/**
 * Two-pane calm editorial Writing Studio (`/journal`).
 *
 * Replaces layered modals/drawers with an uninterrupted notes list beside a clean
 * writing sheet on desktop/tablet, and a clean single-view toggle on phones.
 */
export function JournalApp() {
  const { uid } = useSession();

  const hydrate = useJournal((s) => s.hydrate);
  const ready = useJournal((s) => s.ready);
  const notes = useJournal((s) => s.notes);
  const syncing = useJournal((s) => s.syncing);
  const syncError = useJournal((s) => s.syncError);
  const addNote = useJournal((s) => s.addNote);
  const updateNote = useJournal((s) => s.updateNote);
  const deleteNote = useJournal((s) => s.deleteNote);
  const togglePinNote = useJournal((s) => s.togglePinNote);
  const flush = useJournal((s) => s.flush);

  useEffect(() => {
    hydrate();
  }, [hydrate]);

  useEffect(() => {
    if (!ready || !uid) return;
    void flush(uid);
  }, [ready, uid, flush]);

  const [mode, setMode] = useState<StudioMode>("write");
  const [searchQuery, setSearchQuery] = useState("");
  const [activeCategory, setActiveCategory] = useState<NoteCategory>("all");
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [mobileEditing, setMobileEditing] = useState(false);

  // Local editor fields synchronized with the selected note.
  const [title, setTitle] = useState("");
  const [content, setContent] = useState("");
  const [category, setCategory] = useState<NoteCategory>("all");
  const [color, setColor] = useState<NoteColor>("amber");
  const [imageUrl, setImageUrl] = useState<string | undefined>(undefined);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [saveState, setSaveState] = useState<"saved" | "saving">("saved");
  const [offline, setOffline] = useState(false);

  const fileInputId = useId();
  const titleInputRef = useRef<HTMLInputElement | null>(null);
  const saveTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const previousCountRef = useRef(0);

  useEffect(() => {
    setOffline(!navigator.onLine);
    const up = () => setOffline(false);
    const down = () => setOffline(true);
    window.addEventListener("online", up);
    window.addEventListener("offline", down);
    return () => {
      window.removeEventListener("online", up);
      window.removeEventListener("offline", down);
    };
  }, []);

  const filteredNotes = useMemo(() => {
    const q = searchQuery.toLowerCase().trim();
    return notes
      .filter((n) => {
        if (activeCategory !== "all" && n.category !== activeCategory) return false;
        if (!q) return true;
        return `${n.title} ${n.content}`.toLowerCase().includes(q);
      })
      .sort((a, b) => {
        if (a.pinned !== b.pinned) return b.pinned ? 1 : -1;
        return b.updatedAt - a.updatedAt;
      });
  }, [notes, searchQuery, activeCategory]);

  const selectedNote = useMemo(
    () => notes.find((n) => n.id === selectedId) ?? null,
    [notes, selectedId]
  );

  // Auto-select the newest note cleanly when first loaded or newly added.
  useEffect(() => {
    if (notes.length > previousCountRef.current) {
      const newest = [...notes].sort((a, b) => b.createdAt - a.createdAt)[0];
      if (newest) {
        setSelectedId(newest.id);
      }
    } else if (!selectedId && filteredNotes.length > 0 && window.innerWidth >= 768) {
      setSelectedId(filteredNotes[0]!.id);
    }
    previousCountRef.current = notes.length;
  }, [notes, filteredNotes, selectedId]);

  // Populate editor buffer whenever selected note changes.
  useEffect(() => {
    setConfirmDelete(false);
    setUploadError(null);
    if (!selectedNote) {
      setTitle("");
      setContent("");
      setCategory("all");
      setColor("amber");
      setImageUrl(undefined);
      return;
    }
    setTitle(selectedNote.title);
    setContent(selectedNote.content);
    setCategory(selectedNote.category);
    setColor(selectedNote.color);
    setImageUrl(selectedNote.imageUrl);
  }, [selectedNote?.id]); // eslint-disable-line react-hooks/exhaustive-deps

  // Flush pending edits cleanly when typing or changing metadata.
  const scheduleSave = useCallback(
    (
      targetId: string,
      patch: {
        title: string;
        content: string;
        category: NoteCategory;
        color: NoteColor;
        imageUrl?: string;
      }
    ) => {
      setSaveState("saving");
      if (saveTimerRef.current) clearTimeout(saveTimerRef.current);
      saveTimerRef.current = setTimeout(() => {
        updateNote(targetId, {
          title: patch.title.trim() || "ملاحظة بدون عنوان",
          content: patch.content,
          category: patch.category,
          color: patch.color,
          imageUrl: patch.imageUrl,
        });
        setSaveState("saved");
      }, 450);
    },
    [updateNote]
  );

  const createNewNote = useCallback(
    (tpl?: (typeof STARTER_TEMPLATES)[number]) => {
      if (saveTimerRef.current) {
        clearTimeout(saveTimerRef.current);
        saveTimerRef.current = null;
      }
      addNote({
        title: tpl?.title ?? "صفحة تأمل جديدة",
        content: tpl?.content ?? "",
        category: tpl?.category ?? "all",
        color: tpl?.color ?? "amber",
        pinned: false,
      });
      setMode("write");
      setMobileEditing(true);
      setTimeout(() => titleInputRef.current?.focus(), 60);
    },
    [addNote]
  );

  const selectNote = useCallback((note: Note) => {
    setSelectedId(note.id);
    setMode("write");
    setMobileEditing(true);
  }, []);

  const handleDeleteCurrent = useCallback(() => {
    if (!selectedNote) return;
    if (!confirmDelete) {
      setConfirmDelete(true);
      return;
    }
    if (saveTimerRef.current) {
      clearTimeout(saveTimerRef.current);
      saveTimerRef.current = null;
    }
    const remaining = filteredNotes.filter((n) => n.id !== selectedNote.id);
    deleteNote(selectedNote.id);
    setConfirmDelete(false);
    setSelectedId(remaining[0]?.id ?? null);
    setMobileEditing(false);
  }, [confirmDelete, deleteNote, filteredNotes, selectedNote]);

  const exportMarkdown = useCallback(() => {
    if (!notes.length) return;
    const md = notes
      .map(
        (n) =>
          `# ${n.title}\n_${new Date(n.updatedAt).toLocaleString("ar-EG")} · ${CATEGORY_LABELS[n.category]}_\n\n${n.content}\n`
      )
      .join("\n---\n\n");
    const blob = new Blob([md], { type: "text/markdown;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "mind-in-a-box-journal.md";
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }, [notes]);

  const wordCount = useMemo(() => {
    const trimmed = content.trim();
    return trimmed ? trimmed.split(/\s+/).length : 0;
  }, [content]);

  const wisdomHref = useMemo(() => {
    const excerpt = [title.trim(), content.trim()].filter(Boolean).join(" — ").slice(0, 320);
    return `/wisdom?q=${encodeURIComponent(
      excerpt ? `كتبت في مفكرتي: «${excerpt}». ساعدني على رؤية ما وراء هذه السطور.` : ""
    )}`;
  }, [title, content]);

  return (
    <div className="mx-auto w-full max-w-6xl space-y-5 px-4 py-8 sm:px-6 sm:py-10">
      {/* Clean Single Header */}
      <header className="flex flex-wrap items-center justify-between gap-4 border-b border-hairline pb-5">
        <div>
          <p className="display-latin text-[10px] tracking-[0.26em] text-gold-muted uppercase">
            WRITING STUDIO · JOURNAL
          </p>
          <div className="mt-1 flex items-center gap-3">
            <h1 className="display-arabic text-2xl font-bold text-ink-1 sm:text-3xl">
              المفكرة
            </h1>
            <span className="rounded-full border border-hairline bg-surface-1 px-2.5 py-0.5 text-[11px] text-ink-3">
              {offline
                ? "دون اتصال"
                : syncing || saveState === "saving"
                ? "يحفظ…"
                : syncError
                ? "محفوظ على جهازك"
                : "محفوظ تلقائياً"}
            </span>
          </div>
        </div>

        {/* Mode Switcher + New Note */}
        <div className="flex flex-wrap items-center gap-2.5">
          <nav
            aria-label="أقسام المفكرة"
            className="inline-flex rounded-full border border-hairline bg-surface-1 p-1"
          >
            {(
              [
                { id: "write", label: "الكتابة" },
                { id: "brief", label: "التحليل اليومي" },
                { id: "privacy", label: "الخصوصية والتصدير" },
              ] as const
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                aria-pressed={mode === tab.id}
                onClick={() => setMode(tab.id)}
                className={`min-h-[38px] rounded-full px-4 text-xs font-semibold transition-colors ${
                  mode === tab.id
                    ? "bg-[var(--accent-solid)] text-[var(--text-on-accent-solid)]"
                    : "text-ink-2 hover:text-ink-1"
                }`}
              >
                {tab.label}
              </button>
            ))}
          </nav>

          <button
            type="button"
            onClick={() => createNewNote()}
            className="btn-gold inline-flex min-h-[42px] items-center gap-1.5 px-5 py-2 text-xs font-semibold"
          >
            <Plus className="size-4" aria-hidden="true" />
            <span>ملاحظة جديدة</span>
          </button>
        </div>
      </header>

      {/* Mode 2: Daily AI Reflection Brief (Dedicated clean view) */}
      {mode === "brief" && <DailyPhilosopherBrief source="journal" />}

      {/* Mode 3: Privacy Switch & Markdown Export (Dedicated clean view) */}
      {mode === "privacy" && (
        <div className="space-y-5">
          <AiConsentSwitch />
          <section className="glass flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-hairline p-5">
            <div>
              <h2 className="display-arabic text-base font-bold text-ink-1">
                تصدير مفكرتك كاملة
              </h2>
              <p className="display-arabic mt-1 text-xs text-ink-2">
                تظل كلماتك ملكك دائماً. يمكنك تنزيل كل ملاحظاتك في ملف نصّي منظّم في أي وقت.
              </p>
            </div>
            <button
              type="button"
              onClick={exportMarkdown}
              disabled={notes.length === 0}
              className="btn-ghost min-h-[42px] gap-2 px-5 py-2 text-xs font-semibold disabled:opacity-40"
            >
              <Download className="size-4" aria-hidden="true" />
              <span>تنزيل الملاحظات ({notes.length})</span>
            </button>
          </section>
        </div>
      )}

      {/* Mode 1: Two-Pane Split Writing Studio (No overlays, no clutter) */}
      {mode === "write" && (
        <div className="grid grid-cols-1 overflow-hidden rounded-3xl border border-hairline bg-surface-solid shadow-xl md:min-h-[620px] md:grid-cols-[310px_minmax(0,1fr)]">
          {/* Start Pane: Notes Sidebar */}
          <aside
            aria-label="قائمة الملاحظات"
            className={`flex flex-col border-b border-hairline bg-surface-1 md:border-b-0 md:border-e ${
              mobileEditing ? "hidden md:flex" : "flex"
            }`}
          >
            <div className="border-b border-hairline p-3.5">
              <div className="relative">
                <Search
                  className="pointer-events-none absolute start-3.5 top-1/2 size-4 -translate-y-1/2 text-ink-3"
                  aria-hidden="true"
                />
                <input
                  type="search"
                  aria-label="البحث في الملاحظات"
                  name="notes-search"
                  placeholder="ابحث في ملاحظاتك…"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="field min-h-[40px] w-full py-2 pe-3 ps-9 text-xs"
                />
              </div>

              <div className="mt-2.5 flex items-center gap-1.5 overflow-x-auto pb-0.5">
                {Object.entries(CATEGORY_LABELS).map(([id, label]) => {
                  const active = activeCategory === id;
                  return (
                    <button
                      key={id}
                      type="button"
                      aria-pressed={active}
                      onClick={() => setActiveCategory(id as NoteCategory)}
                      className={`shrink-0 rounded-full border px-2.5 py-1 text-[11px] transition-colors ${
                        active
                          ? "border-gold/60 bg-gold/15 text-gold-light font-semibold"
                          : "border-hairline text-ink-3 hover:text-ink-1"
                      }`}
                    >
                      {label}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="flex-1 overflow-y-auto p-2.5">
              {filteredNotes.length === 0 ? (
                <div className="px-3 py-10 text-center">
                  <p className="display-arabic text-xs leading-relaxed text-ink-3">
                    {searchQuery
                      ? "لا توجد ملاحظات مطابقة لبحثك."
                      : "مفكرتك فارغة الآن. اختر قالباً أو افتح صفحة جديدة للبدء."}
                  </p>
                </div>
              ) : (
                <ul className="flex flex-col gap-1.5">
                  {filteredNotes.map((note) => {
                    const isSelected = note.id === selectedNote?.id;
                    return (
                      <li key={note.id}>
                        <button
                          type="button"
                          onClick={() => selectNote(note)}
                          className={`w-full rounded-2xl border p-3 text-start transition-colors ${
                            isSelected
                              ? "border-gold/50 bg-gold/10 shadow-sm"
                              : "border-transparent hover:border-hairline hover:bg-surface-solid"
                          }`}
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="flex items-center gap-2 min-w-0">
                              <span
                                aria-hidden="true"
                                className={`size-2 shrink-0 rounded-full ${COLOR_DOT[note.color]}`}
                              />
                              <span className="display-arabic truncate text-sm font-semibold text-ink-1">
                                {note.title}
                              </span>
                            </span>
                            {note.pinned && (
                              <Pin className="size-3 shrink-0 text-gold" aria-label="مثبتة" />
                            )}
                          </div>
                          <p className="mt-1 line-clamp-1 text-xs text-ink-3">
                            {note.content.trim() || "صفحة فارغة…"}
                          </p>
                          <p className="mt-1.5 text-[10px] text-ink-3">
                            {new Date(note.updatedAt).toLocaleDateString("ar-EG", {
                              day: "numeric",
                              month: "short",
                            })}{" "}
                            · {CATEGORY_LABELS[note.category]}
                          </p>
                        </button>
                      </li>
                    );
                  })}
                </ul>
              )}
            </div>
          </aside>

          {/* End Pane: Uninterrupted Paper Editor */}
          <section
            aria-label="محرر الملاحظة"
            className={`flex flex-col bg-surface-solid ${
              !mobileEditing && selectedNote ? "hidden md:flex" : "flex"
            }`}
          >
            {selectedNote ? (
              <>
                {/* Inline Utility Toolbar */}
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-hairline px-4 py-3 sm:px-6">
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setMobileEditing(false)}
                      className="inline-flex md:hidden min-h-[38px] items-center gap-1 rounded-full border border-hairline px-3 py-1 text-xs font-medium text-ink-1"
                    >
                      <ArrowRight className="size-3.5" aria-hidden="true" />
                      <span>كل الملاحظات</span>
                    </button>

                    <label htmlFor="editor-category" className="sr-only">
                      التصنيف
                    </label>
                    <select
                      id="editor-category"
                      value={category}
                      onChange={(e) => {
                        const nextCat = e.target.value as NoteCategory;
                        setCategory(nextCat);
                        scheduleSave(selectedNote.id, {
                          title,
                          content,
                          category: nextCat,
                          color,
                          imageUrl,
                        });
                      }}
                      className="min-h-[38px] rounded-full border border-hairline bg-surface-1 px-3 text-xs font-medium text-ink-1 outline-none focus:border-gold/60"
                    >
                      {Object.entries(CATEGORY_LABELS).map(([id, label]) => (
                        <option key={id} value={id}>
                          {label}
                        </option>
                      ))}
                    </select>

                    <div className="hidden sm:flex items-center gap-1.5 ps-1">
                      {(Object.keys(COLOR_DOT) as NoteColor[]).map((c) => (
                        <button
                          key={c}
                          type="button"
                          aria-label={COLOR_LABELS[c]}
                          onClick={() => {
                            setColor(c);
                            scheduleSave(selectedNote.id, {
                              title,
                              content,
                              category,
                              color: c,
                              imageUrl,
                            });
                          }}
                          className={`size-5 rounded-full transition-transform ${COLOR_DOT[c]} ${
                            color === c ? "scale-110 ring-2 ring-gold ring-offset-1" : "opacity-75 hover:opacity-100"
                          }`}
                        />
                      ))}
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-1.5">
                    {(title.trim() || content.trim()) && (
                      <Link
                        href={wisdomHref}
                        className="inline-flex min-h-[38px] items-center gap-1.5 rounded-full border border-gold/40 bg-gold/10 px-3.5 py-1 text-xs font-semibold text-gold-light hover:border-gold/70"
                      >
                        <MessageCircle className="size-3.5" aria-hidden="true" />
                        <span>تأمّل مع فيلسوف</span>
                      </Link>
                    )}

                    <label
                      htmlFor={fileInputId}
                      className="inline-flex min-h-[38px] min-w-[38px] cursor-pointer items-center justify-center rounded-full border border-hairline text-ink-2 hover:border-gold/40 hover:text-ink-1"
                      title="إرفاق صورة"
                    >
                      <ImagePlus className="size-4" aria-hidden="true" />
                      <span className="sr-only">إرفاق صورة</span>
                    </label>
                    <input
                      id={fileInputId}
                      type="file"
                      accept="image/jpeg,image/png,image/webp"
                      className="sr-only"
                      onChange={(e) => {
                        const file = e.target.files?.[0];
                        if (!file) return;
                        if (!["image/jpeg", "image/png", "image/webp"].includes(file.type)) {
                          setUploadError("يُسمح فقط بصور متصفح قياسية.");
                          return;
                        }
                        if (file.size > 5 * 1024 * 1024) {
                          setUploadError("الحد الأقصى للصورة ٥ ميغابايت.");
                          return;
                        }
                        setUploadError(null);
                        void compressImage(file).then((dataUrl) => {
                          setImageUrl(dataUrl);
                          scheduleSave(selectedNote.id, {
                            title,
                            content,
                            category,
                            color,
                            imageUrl: dataUrl,
                          });
                        });
                      }}
                    />

                    <button
                      type="button"
                      onClick={() => togglePinNote(selectedNote.id)}
                      aria-label={selectedNote.pinned ? "إزالة التثبيت" : "تثبيت الملاحظة"}
                      className={`flex min-h-[38px] min-w-[38px] items-center justify-center rounded-full border transition-colors ${
                        selectedNote.pinned
                          ? "border-gold/50 bg-gold/15 text-gold-light"
                          : "border-hairline text-ink-2 hover:border-gold/40"
                      }`}
                    >
                      <Pin className="size-3.5" fill={selectedNote.pinned ? "currentColor" : "none"} />
                    </button>

                    <button
                      type="button"
                      onClick={handleDeleteCurrent}
                      aria-label={confirmDelete ? "تأكيد حذف الملاحظة" : "حذف الملاحظة"}
                      className={`inline-flex min-h-[38px] min-w-[38px] items-center justify-center gap-1 rounded-full border px-2.5 text-xs transition-colors ${
                        confirmDelete
                          ? "border-rose-500 bg-rose-500/15 font-semibold text-ink-1"
                          : "border-hairline text-ink-2 hover:border-rose-500/40"
                      }`}
                    >
                      <Trash2 className="size-3.5" aria-hidden="true" />
                      {confirmDelete && <span>تأكيد؟</span>}
                    </button>
                  </div>
                </div>

                {/* Writing Sheet */}
                <div className="flex-1 overflow-y-auto px-5 py-6 sm:px-8 sm:py-7">
                  <label htmlFor="journal-note-title" className="sr-only">
                    عنوان الملاحظة
                  </label>
                  <input
                    id="journal-note-title"
                    ref={titleInputRef}
                    dir="auto"
                    value={title}
                    onChange={(e) => {
                      const nextTitle = e.target.value;
                      setTitle(nextTitle);
                      scheduleSave(selectedNote.id, {
                        title: nextTitle,
                        content,
                        category,
                        color,
                        imageUrl,
                      });
                    }}
                    placeholder="عنوان الفكرة أو الصفحة…"
                    className="w-full border-0 bg-transparent text-2xl font-bold text-ink-1 outline-none placeholder:text-ink-3"
                  />

                  <div className="my-4 h-px bg-[var(--border-hairline)]" />

                  {uploadError && (
                    <p className="mb-3 text-xs text-gold-light">{uploadError}</p>
                  )}

                  {imageUrl && (
                    <div className="relative mb-5 aspect-video max-w-lg overflow-hidden rounded-2xl border border-hairline">
                      <img src={imageUrl} alt="" className="h-full w-full object-cover" />
                      <button
                        type="button"
                        aria-label="إزالة الصورة"
                        onClick={() => {
                          setImageUrl(undefined);
                          scheduleSave(selectedNote.id, {
                            title,
                            content,
                            category,
                            color,
                            imageUrl: undefined,
                          });
                        }}
                        className="absolute end-2.5 top-2.5 flex size-8 items-center justify-center rounded-full border border-hairline bg-surface-solid text-xs text-ink-1 shadow"
                      >
                        ✕
                      </button>
                    </div>
                  )}

                  <label htmlFor="journal-note-body" className="sr-only">
                    محتوى الملاحظة
                  </label>
                  <textarea
                    id="journal-note-body"
                    dir="auto"
                    value={content}
                    onChange={(e) => {
                      const nextContent = e.target.value;
                      setContent(nextContent);
                      scheduleSave(selectedNote.id, {
                        title,
                        content: nextContent,
                        category,
                        color,
                        imageUrl,
                      });
                    }}
                    rows={14}
                    placeholder="اكتب ما يدور في ذهنك هنا بهدوء… المساحة خالصة لك."
                    className="min-h-[340px] w-full resize-none border-0 bg-transparent text-base leading-[2] text-ink-1 outline-none placeholder:text-ink-3"
                  />
                </div>

                {/* Quiet Footer Bar */}
                <div className="flex flex-wrap items-center justify-between gap-3 border-t border-hairline bg-surface-1 px-5 py-2.5 text-[11px] text-ink-3">
                  <span>
                    {wordCount} كلمة · {content.length} حرف
                  </span>
                  <button
                    type="button"
                    onClick={() => setMode("brief")}
                    className="inline-flex items-center gap-1 font-medium text-gold-light hover:underline underline-offset-4"
                  >
                    <Sparkles className="size-3" aria-hidden="true" />
                    <span>اطلب قراءة يومية بالذكاء الاصطناعي</span>
                  </button>
                </div>
              </>
            ) : (
              /* Clean Welcome Paper with 3 Starter Templates */
              <div className="flex flex-1 flex-col items-center justify-center px-6 py-12 text-center">
                <BookOpen className="mb-4 size-12 text-gold" aria-hidden="true" />
                <h2 className="display-arabic text-xl font-bold text-ink-1">
                  صفحة بيضاء بانتظار أفكارك
                </h2>
                <p className="display-arabic mt-2 max-w-md text-xs leading-relaxed text-ink-2">
                  اختر قالباً فلسفياً جاهزاً لتبدأ خلال ثوانٍ، أو افتح صفحة حرة تكتب فيها ما تشاء.
                </p>

                <div className="mt-7 grid w-full max-w-2xl grid-cols-1 gap-3 sm:grid-cols-3 text-start">
                  {STARTER_TEMPLATES.map((tpl) => (
                    <button
                      key={tpl.title}
                      type="button"
                      onClick={() => createNewNote(tpl)}
                      className="rounded-2xl border border-hairline bg-surface-1 p-4 transition-all hover:border-gold/50 hover:shadow-md"
                    >
                      <h3 className="display-arabic text-sm font-bold text-ink-1">
                        {tpl.title}
                      </h3>
                      <p className="mt-1.5 text-xs leading-relaxed text-ink-3">
                        {tpl.subtitle}
                      </p>
                    </button>
                  ))}
                </div>

                <button
                  type="button"
                  onClick={() => createNewNote()}
                  className="btn-gold mt-6 px-7 py-2.5 text-xs font-semibold"
                >
                  افتح صفحة حرة الآن
                </button>
              </div>
            )}
          </section>
        </div>
      )}
    </div>
  );
}

export default JournalApp;
