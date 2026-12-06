"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import {
  BookOpen,
  Download,
  Edit3,
  MessageCircle,
  Pin,
  Plus,
  Search,
  Sparkles,
  Trash2,
} from "lucide-react";
import { DailyPhilosopherBrief } from "@/components/DailyPhilosopherBrief";
import { AiConsentSwitch } from "@/components/journal/AiConsentSwitch";
import { NoteDrawer } from "@/components/journal/NoteDrawer";
import {
  CATEGORY_ICONS,
  CATEGORY_LABELS,
  COLOR_CLASSES,
} from "@/components/journal/design-tokens";
import { useJournal } from "@/lib/journal/store";
import { type Note, type NoteCategory, type NoteColor } from "@/lib/journal/types";
import { useSession } from "@/lib/session";

interface NoteDraft {
  title: string;
  content: string;
  category: NoteCategory;
  color: NoteColor;
  imageUrl?: string;
}

const PHILOSOPHICAL_TEMPLATES: Array<{
  title: string;
  category: NoteCategory;
  color: NoteColor;
  content: string;
}> = [
  {
    title: "تأمل الصباح الرواقي",
    category: "philosophical",
    color: "amber",
    content:
      "ما الأمر الوحيد الذي أملكه اليوم بالكامل؟\n\nوما القلق الذي يستنزفني رغم أنه خارج سيطرتي؟\n\nما الفضيلة التي أريد أن أحافظ عليها في تعاملاتي اليوم؟\n",
  },
  {
    title: "مراجعة المساء الهادئة",
    category: "habits",
    color: "emerald",
    content:
      "أفضل لحظة صدق عشتها اليوم:\n\nأمر تسرّعتُ فيه وأريد أن أتعلم منه:\n\nكيف أختم يومي بسلام داخلي؟\n",
  },
  {
    title: "تفكيك قرار مصيري",
    category: "goals",
    color: "indigo",
    content:
      "القرار الذي يواجهني الآن:\n\nأسوأ ما قد يحدث وكيف أتعامل معه:\n\nما النصيحة التي سأقدمها لصديق في الموقف نفسه؟\n",
  },
  {
    title: "صفحة تأمل حرة",
    category: "all",
    color: "slate",
    content: "",
  },
];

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

  const [searchQuery, setSearchQuery] = useState("");
  const [activeCategory, setActiveCategory] = useState<NoteCategory>("all");
  const [selectedNoteId, setSelectedNoteId] = useState<string | null>(null);
  const [isDrawerOpen, setIsDrawerOpen] = useState(false);
  const [editingNote, setEditingNote] = useState<Note | null>(null);
  const [showBrief, setShowBrief] = useState(false);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [newNoteDraft, setNewNoteDraft] = useState<NoteDraft>({
    title: "",
    content: "",
    category: "all",
    color: "amber",
    imageUrl: undefined,
  });
  const [offline, setOffline] = useState(false);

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

  const pinnedCount = useMemo(() => notes.filter((n) => n.pinned).length, [notes]);

  const filteredNotes = useMemo(() => {
    return notes
      .filter((n) => {
        if (activeCategory !== "all" && n.category !== activeCategory) return false;
        const q = searchQuery.toLowerCase().trim();
        if (!q) return true;
        const haystack = `${n.title} ${n.content}`.toLowerCase();
        return haystack.includes(q);
      })
      .sort((a, b) => {
        if (a.pinned !== b.pinned) return b.pinned ? 1 : -1;
        return b.updatedAt - a.updatedAt;
      });
  }, [notes, searchQuery, activeCategory]);

  const selectedNote = notes.find((n) => n.id === selectedNoteId);
  const draftRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const openNewWithTemplate = useCallback(
    (tpl?: (typeof PHILOSOPHICAL_TEMPLATES)[number]) => {
      setEditingNote(null);
      setSelectedNoteId(null);
      setNewNoteDraft({
        title: tpl && tpl.content ? tpl.title : "",
        content: tpl?.content ?? "",
        category: tpl?.category ?? "all",
        color: tpl?.color ?? "amber",
        imageUrl: undefined,
      });
      setIsDrawerOpen(true);
    },
    []
  );

  const createNote = useCallback(() => {
    addNote({
      title: newNoteDraft.title.trim() || "ملاحظة تأملية جديدة",
      content: newNoteDraft.content.trim(),
      category: newNoteDraft.category,
      color: newNoteDraft.color,
      imageUrl: newNoteDraft.imageUrl,
      pinned: false,
    });
    setNewNoteDraft({
      title: "",
      content: "",
      category: "all",
      color: "amber",
      imageUrl: undefined,
    });
    setSelectedNoteId(null);
    setIsDrawerOpen(false);
  }, [addNote, newNoteDraft]);

  const saveDraft = useCallback(() => {
    if (draftRef.current) clearTimeout(draftRef.current);
    draftRef.current = setTimeout(() => {
      if (editingNote) {
        updateNote(editingNote.id, {
          title: newNoteDraft.title,
          content: newNoteDraft.content,
          category: newNoteDraft.category,
          color: newNoteDraft.color,
        });
      }
    }, 800);
  }, [editingNote, newNoteDraft, updateNote]);

  useEffect(() => {
    saveDraft();
  }, [saveDraft, newNoteDraft]);

  const handleDelete = useCallback(
    (id: string) => {
      deleteNote(id);
      setConfirmDeleteId(null);
      if (selectedNoteId === id) {
        setSelectedNoteId(null);
        setIsDrawerOpen(false);
      }
    },
    [deleteNote, selectedNoteId]
  );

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

  return (
    <div className="mx-auto w-full max-w-6xl space-y-6 px-4 py-8 sm:px-6 sm:py-12">
      {/* Studio Header */}
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="display-latin text-[11px] tracking-[0.26em] text-gold-muted uppercase">
            WRITING STUDIO · JOURNAL
          </p>
          <h1 className="display-arabic mt-1.5 text-3xl font-bold text-ink-1 sm:text-4xl">
            المفكرة الفلسفية
          </h1>
          <p className="display-arabic mt-2 max-w-xl text-sm leading-relaxed text-ink-2">
            مساحة كتابة هادئة في الوضعين الصباحي والليلي، متصلة مباشرةً بالحكماء الستة وبالقراءة
            الفلسفية اليومية.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setShowBrief((v) => !v)}
            aria-expanded={showBrief}
            className={`inline-flex min-h-[44px] items-center gap-2 rounded-full border px-4 py-2 text-xs font-semibold transition-colors ${
              showBrief
                ? "border-gold/60 bg-gold/15 text-gold-light"
                : "border-gold/35 bg-surface-solid text-ink-1 hover:border-gold/60"
            }`}
          >
            <Sparkles className="size-3.5 text-gold" aria-hidden="true" />
            <span>{showBrief ? "إخفاء التحليل اليومي" : "قراءة الفيلسوف لمفكرتك"}</span>
          </button>

          {notes.length > 0 && (
            <button
              type="button"
              onClick={exportMarkdown}
              className="inline-flex min-h-[44px] items-center gap-1.5 rounded-full border border-hairline bg-surface-solid px-4 py-2 text-xs font-medium text-ink-2 hover:border-gold/40 hover:text-ink-1"
            >
              <Download className="size-3.5" aria-hidden="true" />
              <span>تصدير</span>
            </button>
          )}

          <button
            type="button"
            onClick={() => openNewWithTemplate()}
            className="btn-gold inline-flex min-h-[44px] items-center gap-2 px-5 py-2 text-xs font-semibold"
          >
            <Plus className="size-4" aria-hidden="true" />
            <span>ملاحظة جديدة</span>
          </button>
        </div>
      </header>

      {/* Privacy Switch + Collapsible Daily AI Brief */}
      <AiConsentSwitch compact />

      {showBrief && <DailyPhilosopherBrief source="journal" />}

      {/* Main Writing Workspace Panel */}
      <div className="glass overflow-hidden rounded-3xl border border-hairline shadow-xl">
        {/* Search & Templates Bar */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-hairline bg-surface-1 px-4 py-3.5">
          <div className="relative min-w-[220px] flex-1">
            <Search
              className="pointer-events-none absolute start-3.5 top-1/2 size-4 -translate-y-1/2 text-ink-3"
              aria-hidden="true"
            />
            <input
              type="search"
              aria-label="البحث في الملاحظات"
              name="notes-search"
              placeholder="ابحث في ملاحظاتك أو تأملاتك…"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="field min-h-[42px] w-full py-2 pe-4 ps-10 text-xs"
            />
          </div>

          <div className="flex flex-wrap items-center gap-2 text-[11px] text-ink-3">
            <span>
              {notes.length} ملاحظة{pinnedCount > 0 ? ` · ${pinnedCount} مثبتة` : ""}
            </span>
            {syncing && <span>· يحفظ…</span>}
            {syncError && <span>· محفوظ محلياً</span>}
            {offline && <span className="text-gold-light">· دون اتصال</span>}
          </div>
        </div>

        {/* Category Filter Tabs */}
        <div className="flex items-center gap-1.5 overflow-x-auto border-b border-hairline bg-surface-solid px-4 py-2.5">
          {Object.entries(CATEGORY_LABELS).map(([id, label]) => {
            const active = activeCategory === id;
            const Icon = CATEGORY_ICONS[id as NoteCategory];
            return (
              <button
                key={id}
                type="button"
                aria-pressed={active}
                onClick={() => setActiveCategory(id as NoteCategory)}
                className={`flex min-h-[38px] shrink-0 items-center gap-1.5 rounded-full border px-3.5 py-1.5 text-xs transition-colors ${
                  active
                    ? "border-gold/60 bg-gold/15 text-gold-light font-semibold"
                    : "border-hairline text-ink-2 hover:border-gold/40 hover:text-ink-1"
                }`}
              >
                <Icon className="size-3.5" aria-hidden="true" />
                <span>{label}</span>
              </button>
            );
          })}
        </div>

        {/* Quick Templates Strip */}
        <div className="flex flex-wrap items-center gap-2 border-b border-hairline bg-surface-1 px-4 py-2.5">
          <span className="text-[11px] font-medium text-ink-3">قوالب سريعة:</span>
          {PHILOSOPHICAL_TEMPLATES.map((tpl) => (
            <button
              key={tpl.title}
              type="button"
              onClick={() => openNewWithTemplate(tpl)}
              className="min-h-[34px] rounded-full border border-hairline bg-surface-solid px-3 py-1 text-[11px] text-ink-2 transition-colors hover:border-gold/45 hover:text-ink-1"
            >
              + {tpl.title}
            </button>
          ))}
        </div>

        {/* Notes Grid / Empty State */}
        <div className="p-4 sm:p-6">
          {filteredNotes.length === 0 ? (
            <div className="flex min-h-[34vh] flex-col items-center justify-center px-4 py-10 text-center">
              <BookOpen className="mb-4 size-14 text-gold" aria-hidden="true" />
              <h2 className="display-arabic mb-2 text-lg font-bold text-ink-1">
                {searchQuery ? "لا توجد ملاحظات مطابقة" : "صفحتك الأولى تنتظر"}
              </h2>
              <p className="display-arabic max-w-md text-xs leading-relaxed text-ink-2">
                {searchQuery
                  ? "جرّب كلمة بحث أخرى أو اعرض جميع التصنيفات."
                  : "ابدأ بصفحة حرة أو اختر أحد قوالب التأمل الصباحية والمسائية، ويمكنك إرسال أي ملاحظة مباشرة للحوار مع فيلسوف."}
              </p>
              {!searchQuery && (
                <div className="mt-6 flex flex-wrap justify-center gap-2.5">
                  <button
                    type="button"
                    onClick={() => openNewWithTemplate(PHILOSOPHICAL_TEMPLATES[0])}
                    className="btn-gold px-6 py-2.5 text-xs font-semibold"
                  >
                    ابدأ بتأمل الصباح
                  </button>
                  <button
                    type="button"
                    onClick={() => openNewWithTemplate()}
                    className="btn-ghost px-5 py-2.5 text-xs"
                  >
                    صفحة بيضاء حرة
                  </button>
                </div>
              )}
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {filteredNotes.map((note) => (
                <NoteCard
                  key={note.id}
                  note={note}
                  isActive={selectedNoteId === note.id}
                  confirmingDelete={confirmDeleteId === note.id}
                  onSelect={() => {
                    setSelectedNoteId(note.id);
                    setEditingNote(note);
                    setNewNoteDraft({
                      title: note.title,
                      content: note.content,
                      category: note.category,
                      color: note.color,
                      imageUrl: note.imageUrl,
                    });
                    setIsDrawerOpen(true);
                  }}
                  onPin={() => togglePinNote(note.id)}
                  onDeleteClick={() => {
                    if (confirmDeleteId === note.id) {
                      handleDelete(note.id);
                    } else {
                      setConfirmDeleteId(note.id);
                    }
                  }}
                  onEdit={() => {
                    setEditingNote(note);
                    setSelectedNoteId(note.id);
                    setNewNoteDraft({
                      title: note.title,
                      content: note.content,
                      category: note.category,
                      color: note.color,
                      imageUrl: note.imageUrl,
                    });
                    setIsDrawerOpen(true);
                  }}
                />
              ))}
            </div>
          )}
        </div>
      </div>

      <NoteDrawer
        open={isDrawerOpen}
        note={selectedNote ?? undefined}
        _isEditing={!!editingNote}
        draft={newNoteDraft}
        setDraft={setNewNoteDraft}
        onSave={createNote}
        onUpdate={() => {
          if (editingNote) {
            updateNote(editingNote.id, {
              title: newNoteDraft.title,
              content: newNoteDraft.content,
              category: newNoteDraft.category,
              color: newNoteDraft.color,
              imageUrl: newNoteDraft.imageUrl,
            });
            setEditingNote(null);
            setIsDrawerOpen(false);
          }
        }}
        onDelete={editingNote ? () => handleDelete(editingNote.id) : undefined}
        onPin={togglePinNote}
        onClose={() => {
          setIsDrawerOpen(false);
          setSelectedNoteId(null);
          setEditingNote(null);
          setNewNoteDraft({
            title: "",
            content: "",
            category: "all",
            color: "amber",
            imageUrl: undefined,
          });
        }}
      />
    </div>
  );
}

function NoteCard({
  note,
  isActive,
  confirmingDelete,
  onSelect,
  onPin,
  onDeleteClick,
  onEdit,
}: {
  note: Note;
  isActive: boolean;
  confirmingDelete: boolean;
  onSelect: () => void;
  onPin: () => void;
  onDeleteClick: () => void;
  onEdit: () => void;
}) {
  const colorClass = COLOR_CLASSES[note.color];
  const isPinned = note.pinned;
  const Icon = CATEGORY_ICONS[note.category];
  const wisdomExcerpt = [note.title, note.content].filter(Boolean).join(" — ").slice(0, 300);

  return (
    <article
      className={`group relative flex flex-col rounded-2xl border p-4 cursor-pointer transition-all duration-200 ${colorClass} ${
        isActive
          ? "ring-2 ring-gold shadow-lg"
          : "hover:border-gold/55 hover:shadow-xl hover:-translate-y-0.5"
      }`}
      onClick={onSelect}
    >
      <div className="mb-3 flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <div className="flex size-8 items-center justify-center rounded-xl border border-hairline bg-surface-1 text-gold">
            <Icon className="size-4" aria-hidden="true" />
          </div>
          <span className="text-[11px] font-medium text-ink-3">
            {CATEGORY_LABELS[note.category]}
          </span>
        </div>
        {isPinned && (
          <span className="inline-flex items-center gap-1 rounded-full border border-gold/35 bg-gold/10 px-2.5 py-0.5 text-[10px] font-semibold text-gold-light">
            <Pin className="size-3" aria-hidden="true" />
            مثبتة
          </span>
        )}
      </div>

      {note.imageUrl && (
        <div className="mb-3 aspect-video overflow-hidden rounded-xl border border-hairline">
          <img
            src={note.imageUrl}
            alt=""
            loading="lazy"
            className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
          />
        </div>
      )}

      <h3 className="display-arabic mb-1.5 line-clamp-2 text-base font-bold leading-snug text-ink-1">
        {note.title}
      </h3>

      <p className="display-arabic mb-4 flex-1 line-clamp-3 text-xs leading-relaxed text-ink-2">
        {note.content || "لا يوجد محتوى بعد."}
      </p>

      <div className="flex flex-wrap items-center justify-between gap-2 border-t border-hairline pt-3">
        <span className="text-[11px] text-ink-3">
          {new Date(note.updatedAt).toLocaleDateString("ar-EG", {
            day: "numeric",
            month: "short",
          })}
        </span>

        <div
          className="flex items-center gap-1.5"
          onClick={(e) => e.stopPropagation()}
        >
          <Link
            href={`/wisdom?q=${encodeURIComponent(
              `تأمّل معي هذه الملاحظة من مفكرتي: «${wisdomExcerpt}»`
            )}`}
            aria-label={`تأمّل ${note.title} مع فيلسوف`}
            title="تأمّل مع فيلسوف"
            className="inline-flex min-h-[36px] items-center gap-1 rounded-full border border-gold/30 bg-surface-1 px-2.5 py-1 text-[11px] font-medium text-gold-light hover:border-gold/60"
          >
            <MessageCircle className="size-3.5" aria-hidden="true" />
            <span>ناقشها</span>
          </Link>

          <button
            type="button"
            onClick={onPin}
            aria-label={isPinned ? "إزالة التثبيت" : "تثبيت"}
            className="flex min-h-[36px] min-w-[36px] items-center justify-center rounded-full border border-hairline text-ink-2 hover:border-gold/50 hover:text-gold-light"
          >
            <Pin className="size-3.5" fill={isPinned ? "currentColor" : "none"} />
          </button>

          <button
            type="button"
            onClick={onEdit}
            aria-label="تعديل"
            className="flex min-h-[36px] min-w-[36px] items-center justify-center rounded-full border border-hairline text-ink-2 hover:border-gold/50 hover:text-ink-1"
          >
            <Edit3 className="size-3.5" />
          </button>

          <button
            type="button"
            onClick={onDeleteClick}
            aria-label={confirmingDelete ? "تأكيد الحذف" : "حذف"}
            title={confirmingDelete ? "اضغط مجدداً لتأكيد الحذف" : "حذف"}
            className={`flex min-h-[36px] min-w-[36px] items-center justify-center rounded-full border transition-colors ${
              confirmingDelete
                ? "border-rose-500 bg-rose-500/15 text-ink-1 px-2 text-[11px]"
                : "border-hairline text-ink-2 hover:border-rose-500/50 hover:text-ink-1"
            }`}
          >
            {confirmingDelete ? "تأكيد؟" : <Trash2 className="size-3.5" />}
          </button>
        </div>
      </div>
    </article>
  );
}

export default JournalApp;
