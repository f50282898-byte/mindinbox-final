import { BookOpen, Brain, MessageSquare, Target, CheckCheck } from "lucide-react";
import { type NoteCategory, type NoteColor } from "@/lib/journal/types";

export const CATEGORY_LABELS: Record<NoteCategory, string> = {
  all: "جميع الملاحظات",
  philosophical: "تأملات فلسفية",
  chat: "مقتطفات من الحوار",
  goals: "أهداف وعادات",
  habits: "تتبّع العادات",
};

export const CATEGORY_ICONS: Record<NoteCategory, React.ElementType> = {
  all: BookOpen,
  philosophical: Brain,
  chat: MessageSquare,
  goals: Target,
  habits: CheckCheck,
};

export const COLOR_CLASSES: Record<NoteColor, string> = {
  amber: "bg-surface-solid border-gold/35",
  emerald: "bg-surface-solid border-emerald-600/35",
  rose: "bg-surface-solid border-rose-500/35",
  indigo: "bg-surface-solid border-indigo-500/35",
  slate: "bg-surface-solid border-hairline",
};

export const COLOR_LABELS: Record<NoteColor, string> = {
  amber: "ذهبي",
  emerald: "زمردي",
  rose: "وردي",
  indigo: "نيلي",
  slate: "رمادي",
};
