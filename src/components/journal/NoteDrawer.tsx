"use client";

import { useEffect, useId, useMemo, useRef, useState } from "react";
import Link from "next/link";
import {
  ArrowLeft,
  BookOpen,
  Maximize2,
  MessageCircle,
  Minimize2,
  Pin,
  Trash2,
} from "lucide-react";
import {
  CATEGORY_ICONS,
  CATEGORY_LABELS,
  COLOR_CLASSES,
  COLOR_LABELS,
} from "@/components/journal/design-tokens";
import { type Note, type NoteCategory, type NoteColor } from "@/lib/journal/types";

interface NoteDrawerProps {
  open: boolean;
  note?: Note;
  _isEditing: boolean;
  draft: {
    title: string;
    content: string;
    category: NoteCategory;
    color: NoteColor;
    imageUrl?: string;
  };
  setDraft: (v: {
    title: string;
    content: string;
    category: NoteCategory;
    color: NoteColor;
    imageUrl?: string;
  }) => void;
  onSave: () => void;
  onUpdate: () => void;
  onDelete?: () => void;
  onPin: (id: string) => void;
  onClose: () => void;
}

const COLOR_BG: Record<NoteColor, string> = {
  amber: "bg-amber-500",
  emerald: "bg-emerald-500",
  rose: "bg-rose-500",
  indigo: "bg-indigo-500",
  slate: "bg-slate-400",
};

/** Compress an image file to a JPEG data URL capped at 1200px on the longest side. */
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

export function NoteDrawer({
  open,
  note,
  _isEditing,
  draft,
  setDraft,
  onSave,
  onUpdate,
  onDelete,
  onPin,
  onClose,
}: NoteDrawerProps) {
  const titleRef = useRef<HTMLInputElement | null>(null);
  const fileInputId = useId();
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [focusMode, setFocusMode] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);

  useEffect(() => {
    if (open) {
      setConfirmDelete(false);
      titleRef.current?.focus();
    } else {
      setFocusMode(false);
    }
  }, [open]);

  const wordCount = useMemo(() => {
    const trimmed = draft.content.trim();
    return trimmed ? trimmed.split(/\s+/).length : 0;
  }, [draft.content]);

  const wisdomHref = useMemo(() => {
    const excerpt = [draft.title.trim(), draft.content.trim()]
      .filter(Boolean)
      .join(" — ")
      .slice(0, 320);
    return `/wisdom?q=${encodeURIComponent(
      excerpt
        ? `كتبت هذه الملاحظة في مفكرتي، ساعدني على تأمّلها بعمق: «${excerpt}»`
        : ""
    )}`;
  }, [draft.title, draft.content]);

  const DrawerIcon = note ? CATEGORY_ICONS[note.category] : BookOpen;
  void _isEditing;

  return (
    <div
      className={`fixed inset-0 z-50 flex ${open ? "pointer-events-auto" : "pointer-events-none"}`}
      aria-hidden={!open}
    >
      <div
        className={`absolute inset-0 bg-black/60 backdrop-blur-sm transition-opacity duration-300 ${
          open ? "opacity-100" : "opacity-0"
        }`}
        onClick={onClose}
        aria-hidden="true"
      />

      <div
        className={`relative ms-auto flex h-full w-full flex-col border-s border-hairline bg-surface-solid shadow-2xl transition-transform duration-300 ${
          focusMode ? "max-w-4xl" : "max-w-2xl"
        } ${open ? "translate-x-0" : "translate-x-full"}`}
      >
        {/* Drawer Header */}
        <div className="flex shrink-0 items-center justify-between gap-3 border-b border-hairline bg-surface-1 px-5 py-3.5">
          <div className="flex min-w-0 items-center gap-2.5">
            <div className="flex size-9 shrink-0 items-center justify-center rounded-xl border border-gold/30 bg-surface-solid text-gold">
              <DrawerIcon className="size-4" aria-hidden="true" />
            </div>
            <div className="min-w-0">
              <h3
                className={`display-arabic truncate text-sm font-bold ${
                  note?.pinned ? "text-gold-light" : "text-ink-1"
                }`}
              >
                {draft.title.trim() || note?.title || "ملاحظة جديدة"}
              </h3>
              <p className="text-[11px] text-ink-3">
                {wordCount} كلمة · {draft.content.length} حرف
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1.5">
            {(draft.title.trim() || draft.content.trim()) && (
              <Link
                href={wisdomHref}
                className="hidden sm:inline-flex min-h-[40px] items-center gap-1.5 rounded-full border border-gold/35 bg-gold/10 px-3.5 py-1.5 text-xs font-semibold text-gold-light hover:border-gold/60"
              >
                <MessageCircle className="size-3.5" aria-hidden="true" />
                <span>تأمّل مع فيلسوف</span>
              </Link>
            )}

            <button
              type="button"
              onClick={() => setFocusMode((v) => !v)}
              aria-label={focusMode ? "إنهاء وضع التركيز" : "وضع الكتابة المركّزة"}
              title={focusMode ? "إنهاء وضع التركيز" : "وضع الكتابة المركّزة"}
              className="flex min-h-[40px] min-w-[40px] items-center justify-center rounded-full border border-hairline text-ink-2 transition-colors hover:border-gold/40 hover:text-ink-1"
            >
              {focusMode ? <Minimize2 className="size-4" /> : <Maximize2 className="size-4" />}
            </button>

            {note && (
              <button
                type="button"
                onClick={() => onPin(note.id)}
                aria-label={note.pinned ? "إزالة التثبيت" : "تثبيت"}
                className="flex min-h-[40px] min-w-[40px] items-center justify-center rounded-full border border-hairline text-ink-2 transition-colors hover:border-gold/40 hover:text-gold-light"
              >
                <Pin className="size-4" fill={note.pinned ? "currentColor" : "none"} />
              </button>
            )}

            <button
              type="button"
              onClick={onClose}
              aria-label="إغلاق"
              className="flex min-h-[40px] min-w-[40px] items-center justify-center rounded-full border border-hairline text-ink-2 transition-colors hover:border-gold/40 hover:text-ink-1"
            >
              <ArrowLeft className="size-4" />
            </button>
          </div>
        </div>

        {/* Drawer Body */}
        <div className="flex-1 overflow-y-auto px-5 py-5">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (note) onUpdate();
              else onSave();
            }}
            className="flex flex-col gap-5"
          >
            <label htmlFor="drawer-note-title" className="sr-only">
              عنوان الملاحظة
            </label>
            <input
              id="drawer-note-title"
              ref={titleRef}
              dir="auto"
              value={draft.title}
              onChange={(e) => setDraft({ ...draft, title: e.target.value })}
              placeholder="عنوان الفكرة أو الملاحظة…"
              className="w-full border-b border-hairline bg-transparent pb-2.5 text-xl font-bold text-ink-1 outline-none placeholder:text-ink-3 focus:border-gold/60"
            />

            <div className="flex flex-wrap items-center gap-2">
              <span className="text-[11px] font-medium text-ink-3">التصنيف:</span>
              {Object.entries(CATEGORY_LABELS).map(([id, label]) => {
                const isActive = draft.category === id;
                return (
                  <button
                    key={id}
                    type="button"
                    onClick={() => setDraft({ ...draft, category: id as NoteCategory })}
                    className={`min-h-[34px] rounded-full border px-3 py-1 text-xs transition-colors ${
                      isActive
                        ? "border-gold/60 bg-gold/15 text-gold-light font-semibold"
                        : "border-hairline text-ink-2 hover:border-gold/40 hover:text-ink-1"
                    }`}
                  >
                    {label}
                  </button>
                );
              })}
            </div>

            <div>
              <label htmlFor="drawer-note-content" className="sr-only">
                محتوى الملاحظة
              </label>
              <textarea
                id="drawer-note-content"
                dir="auto"
                value={draft.content}
                onChange={(e) => setDraft({ ...draft, content: e.target.value })}
                rows={focusMode ? 18 : 12}
                placeholder="اكتب فكرتك هنا بحرّية… لا قيود، والمساحة تتّسع لما تشاء."
                className="field min-h-[260px] w-full resize-none text-[0.98rem] leading-[1.9]"
              />
            </div>

            <div className="flex flex-wrap items-center justify-between gap-4 border-t border-hairline pt-4">
              <div className="flex items-center gap-2.5">
                <span className="text-xs font-medium text-ink-3">اللون:</span>
                <div className="flex gap-2">
                  {Object.entries(COLOR_CLASSES).map(([color]) => {
                    const isActive = draft.color === color;
                    return (
                      <button
                        key={color}
                        type="button"
                        onClick={() => setDraft({ ...draft, color: color as NoteColor })}
                        aria-label={COLOR_LABELS[color as NoteColor]}
                        className={`size-7 rounded-full border transition-transform ${
                          COLOR_BG[color as NoteColor]
                        } ${isActive ? "scale-110 ring-2 ring-gold ring-offset-2" : "border-hairline"}`}
                      />
                    );
                  })}
                </div>
              </div>

              {(draft.title.trim() || draft.content.trim()) && (
                <Link
                  href={wisdomHref}
                  className="inline-flex sm:hidden min-h-[40px] items-center gap-1.5 rounded-full border border-gold/40 bg-gold/10 px-4 py-1.5 text-xs font-semibold text-gold-light"
                >
                  <MessageCircle className="size-3.5" aria-hidden="true" />
                  <span>تأمّل مع فيلسوف</span>
                </Link>
              )}
            </div>

            <div className="border-t border-hairline pt-4">
              <label
                htmlFor={fileInputId}
                className="mb-2 block text-xs font-medium text-ink-2"
              >
                صورة مرفقة (اختياري)
              </label>
              <input
                id={fileInputId}
                type="file"
                accept="image/jpeg,image/png,image/webp"
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  if (!file) return;
                  const allowedTypes = ["image/jpeg", "image/png", "image/webp"];
                  if (!allowedTypes.includes(file.type)) {
                    setUploadError("نوع الملف غير مدعوم. يُسمح فقط بصور متصفح قياسية.");
                    return;
                  }
                  if (file.size > 5 * 1024 * 1024) {
                    setUploadError("حجم الصورة كبير جداً. الحد الأقصى ٥ ميغابايت.");
                    return;
                  }
                  setUploadError(null);
                  void compressImage(file).then((dataUrl) =>
                    setDraft({ ...draft, imageUrl: dataUrl })
                  );
                }}
                className="block w-full text-xs text-ink-2 file:me-3 file:min-h-[38px] file:rounded-full file:border file:border-gold/30 file:bg-surface-1 file:px-4 file:py-1.5 file:text-xs file:font-semibold file:text-gold-light"
              />
              {uploadError && <p className="mt-2 text-xs text-gold-light">{uploadError}</p>}
              {(draft.imageUrl ?? note?.imageUrl) && (
                <div className="relative mt-3 aspect-video overflow-hidden rounded-xl border border-hairline">
                  <img
                    src={draft.imageUrl ?? note!.imageUrl}
                    alt=""
                    className="h-full w-full object-cover"
                  />
                  <button
                    type="button"
                    onClick={() => setDraft({ ...draft, imageUrl: undefined })}
                    aria-label="إزالة الصورة"
                    className="absolute end-2 top-2 flex size-8 items-center justify-center rounded-full bg-surface-solid border border-hairline text-xs text-ink-1 shadow"
                  >
                    ✕
                  </button>
                </div>
              )}
            </div>

            <div className="flex flex-wrap items-center justify-end gap-2.5 border-t border-hairline pt-4">
              <button
                type="button"
                onClick={onClose}
                className="min-h-[44px] rounded-full px-5 py-2 text-xs font-medium text-ink-2 hover:bg-surface-1 hover:text-ink-1 transition-colors"
              >
                إلغاء
              </button>

              {note && onDelete && (
                <button
                  type="button"
                  onClick={() => {
                    if (!confirmDelete) {
                      setConfirmDelete(true);
                      return;
                    }
                    onDelete();
                    onClose();
                  }}
                  className={`inline-flex min-h-[44px] items-center gap-1.5 rounded-full border px-4 py-2 text-xs font-semibold transition-colors ${
                    confirmDelete
                      ? "border-rose-500 bg-rose-500/15 text-ink-1"
                      : "border-hairline text-ink-2 hover:border-rose-500/50 hover:text-ink-1"
                  }`}
                >
                  <Trash2 className="size-3.5" aria-hidden="true" />
                  <span>{confirmDelete ? "تأكيد الحذف النهائي" : "حذف"}</span>
                </button>
              )}

              <button
                type="submit"
                disabled={!draft.title.trim() && !draft.content.trim()}
                className="btn-gold min-h-[44px] px-7 py-2.5 text-sm font-semibold disabled:cursor-not-allowed disabled:opacity-40"
              >
                {note ? "حفظ التحديث" : "حفظ الملاحظة"}
              </button>
            </div>
          </form>
        </div>
      </div>
    </div>
  );
}
