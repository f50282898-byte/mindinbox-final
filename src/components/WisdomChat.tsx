"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Check,
  Copy,
  History,
  MessageSquarePlus,
  PanelRightClose,
  PanelRightOpen,
  Quote,
  RefreshCw,
  Trash2,
  Sparkles,
  BookOpen,
  X,
} from "lucide-react";
import { GateDialog } from "@/components/GateDialog";
import { BottomSheet } from "@/components/BottomSheet";
import { Markdown, markdownToText } from "@/components/Markdown";
import { PersonaCards } from "@/components/PersonaCards";
import { QuotaMeter } from "@/components/QuotaMeter";
import { recentWisdomTurns } from "@/lib/ai/recent-wisdom-turns";
import { getPersona, PERSONAS } from "@/lib/ai/personas";
import { AI_DISCLOSURE_AR } from "@/lib/ai/prompts";
import {
  deleteRemote,
  renameRemote,
  useConversations,
  type Conversation,
} from "@/lib/conversations";
import { useSession } from "@/lib/session";
import { auth as firebaseAuth } from "@/lib/firebase";
import { useAppStore } from "@/lib/store";
import { writeEntry } from "@/lib/session";
import { consumeStream, readErrorBody } from "@/lib/stream-client";
import { useJournal } from "@/lib/journal/store";
import { sanitizeContent, sanitizeTitle } from "@/lib/security/sanitize";

/**
 * /wisdom — Multi-conversation philosophical AI workspace.
 *
 * Features:
 *  - Persistent multi-thread sidebar on desktop + slide-over drawer on mobile
 *    for both guests and signed-in members (local-first + Firestore sync).
 *  - Compact 6-philosopher switcher with circular pencil-sketch avatars.
 *  - Letter-styled streaming replies with philosopher closing spirit & toolbar.
 */

const OPENING_QUESTIONS = [
  "ما الفرق بين أن تعيش حياة، وأن تكون حيّاً فحسب؟",
  "إذا كانت الفضيلة فعلاً، فما الذي يجعل الفعل فعلاً لا مجرّد نية؟",
  "أين تقف حدود العقل، وما الذي لا يستطيع تبريره؟",
] as const;

const QUICK_PROMPTS = [
  "كيف أجد السكينة وسط ضجيج التفكير المستمر؟",
  "ما الفرق بين الصبر عن وعي والاستسلام للواقع؟",
  "كيف أتحرر من الخوف من المجهول؟",
  "هل يقودنا العقل أم تحركنا العاطفة من حيث لا نشعر؟",
] as const;

type Status = "idle" | "streaming" | "error";

export function WisdomChat() {
  const { state: authState, uid } = useSession();
  const isMember = useAppStore((s) => s.tier === "oracle" || s.tier === "sanctum");
  const router = useRouter();
  const attemptsLeft = useAppStore((s) => s.attemptsLeft);
  const setAttemptsLeft = useAppStore((s) => s.setAttemptsLeft);
  const openGate = useAppStore((s) => s.openGate);

  const conversations = useConversations((s) => s.conversations);
  const activeId = useConversations((s) => s.activeId);
  const hydrate = useConversations((s) => s.hydrate);
  const createConversation = useConversations((s) => s.create);
  const setActive = useConversations((s) => s.setActive);
  const appendMessage = useConversations((s) => s.appendMessage);
  const patchMessage = useConversations((s) => s.patchMessage);
  const renameConversation = useConversations((s) => s.rename);
  const removeConversation = useConversations((s) => s.remove);
  const syncTo = useConversations((s) => s.syncTo);

  const addNote = useJournal((s) => s.addNote);

  const active = conversations.find((c) => c.id === activeId) ?? null;
  const personaId = active?.personaId ?? "plato";
  const persona = getPersona(personaId);

  const [draft, setDraft] = useState("");
  const [status, setStatus] = useState<Status>("idle");
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [online, setOnline] = useState(true);
  const [renaming, setRenaming] = useState<string | null>(null);
  const [renameValue, setRenameValue] = useState("");
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [mobileHistoryOpen, setMobileHistoryOpen] = useState(false);
  const [bottomSheetOpen, setBottomSheetOpen] = useState(false);
  const [bottomSheetContent, setBottomSheetContent] = useState<{
    title: string;
    content: string;
  } | null>(null);

  const abortRef = useRef<AbortController | null>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);
  const transcriptRef = useRef<HTMLDivElement>(null);
  const bottomRef = useRef<HTMLDivElement>(null);
  const handledInitialQueryRef = useRef(false);

  useEffect(() => {
    hydrate();
  }, [hydrate]);

  useEffect(() => {
    if (authState === "unavailable") return;
    void syncTo(uid);
  }, [authState, uid, syncTo]);

  useEffect(() => {
    const up = () => { setOnline(true); setError(null); };
    const down = () => setOnline(false);
    setOnline(navigator.onLine);
    window.addEventListener("online", up);
    window.addEventListener("offline", down);
    return () => {
      window.removeEventListener("online", up);
      window.removeEventListener("offline", down);
    };
  }, []);

  useEffect(() => {
    const el = transcriptRef.current;
    if (!el) return;
    const nearBottom =
      el.scrollHeight - el.scrollTop - el.clientHeight < 160;
    if (nearBottom) {
      bottomRef.current?.scrollIntoView({ behavior: "smooth", block: "end" });
    }
  }, [active?.messages, status]);

  const send = useCallback(
    async (textOverride?: string, opts?: { replaceMessageId?: string; conversation?: Conversation }) => {
      const text = (textOverride ?? draft).trim();
      if (!text || status === "streaming") return;

      const conversation =
        opts?.conversation ?? active ?? createConversation(personaId, text);
      const sendingPersona = conversation.personaId;

      setError(null);
      setNotice(null);
      setDraft("");

      const userMessageId = crypto.randomUUID();
      const assistantMessageId = opts?.replaceMessageId ?? crypto.randomUUID();

      if (!opts?.replaceMessageId) {
        appendMessage(conversation.id, {
          id: userMessageId,
          role: "user",
          content: text,
          createdAt: Date.now(),
          complete: true,
        });
        appendMessage(conversation.id, {
          id: assistantMessageId,
          role: "assistant",
          content: "",
          personaId: sendingPersona,
          createdAt: Date.now(),
          complete: false,
        });
      }

      abortRef.current?.abort();
      const controller = new AbortController();
      abortRef.current = controller;

      setStatus("streaming");

      const priorMessages = opts?.replaceMessageId
        ? conversation.messages.slice(0, conversation.messages.findIndex((m) => m.id === opts.replaceMessageId))
        : conversation.messages;
      const history = priorMessages
        .filter((m) => m.content.trim())
        .map((m) => ({ role: m.role, content: m.content }));

      try {
        const token = await firebaseAuth?.currentUser?.getIdToken();
        const res = await fetch("/api/ai", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            ...(token ? { Authorization: `Bearer ${token}` } : {}),
          },
          body: JSON.stringify({
            messages: recentWisdomTurns(opts?.replaceMessageId ? history : [...history, { role: "user", content: text }]),
            personaId: sendingPersona,
          }),
          signal: controller.signal,
        });

        if (!res.ok) {
          const body = await readErrorBody(res);
          if (body?.code === "GATE") {
            setAttemptsLeft(0);
            openGate();
            setError(null);
          } else {
            setError(body?.error ?? "تعذّر الاتصال بالخدمة.");
          }
          patchMessage(conversation.id, assistantMessageId, { complete: true });
          setStatus("idle");
          return;
        }

        let accumulated = "";
        const outcome = await consumeStream(
          res.body,
          {
            onDelta: (chunk) => {
              accumulated += chunk;
              patchMessage(conversation.id, assistantMessageId, {
                content: accumulated,
                complete: false,
              });
              setStatus("streaming");
            },
            onQuota: (remaining) => setAttemptsLeft(remaining),
          },
          controller.signal
        );

        if (outcome.text) {
          patchMessage(conversation.id, assistantMessageId, {
            content: accumulated || outcome.text,
            complete: outcome.completed,
          });
        } else {
          patchMessage(conversation.id, assistantMessageId, { complete: true });
        }

        if (outcome.error) setError(outcome.error);
        else if (!outcome.completed) setError("انقطع الرد قبل اكتماله.");
        setStatus("idle");
      } catch (err) {
        if ((err as Error)?.name === "AbortError") {
          patchMessage(conversation.id, assistantMessageId, { complete: true });
          setStatus("idle");
          return;
        }
        setError(
          online
            ? "انقطع الاتصال. تحقّق من الشبكة ثم أعد المحاولة."
            : "لا يوجد اتصال. سيُحفظ ما كتبته، وأعد المحاولة عند عودة الشبكة."
        );
        patchMessage(conversation.id, assistantMessageId, { complete: true });
        setStatus("idle");
      } finally {
        if (abortRef.current === controller) abortRef.current = null;
      }
    },
    [
      active, createConversation, draft, openGate, online, personaId,
      patchMessage, appendMessage, setAttemptsLeft, status,
    ]
  );

  useEffect(() => {
    if (typeof window === "undefined" || handledInitialQueryRef.current) return;
    const params = new URLSearchParams(window.location.search);
    const p = params.get("philosopher");
    const q = params.get("q");
    if (!p && !q) return;
    handledInitialQueryRef.current = true;

    const chosen = getPersona(p);
    const questionText = (q ?? "").trim();
    if (questionText) {
      const conv = createConversation(chosen.id, questionText);
      setActive(conv.id);
      window.history.replaceState({}, "", "/wisdom");
      void send(questionText, { conversation: conv });
    } else if (p) {
      const conv = createConversation(chosen.id, chosen.nameAr);
      setActive(conv.id);
      window.history.replaceState({}, "", "/wisdom");
    }
  }, [createConversation, setActive, send]);

  async function copyMessage(messageId: string, content: string) {
    try {
      await navigator.clipboard.writeText(markdownToText(content));
      setCopiedId(messageId);
      setTimeout(() => setCopiedId(null), 1800);
    } catch {
      setError("تعذّر النسخ إلى الحافظة.");
    }
  }

  async function saveToJournal(conversation: Conversation, content: string) {
    try {
      await writeEntry("thought", content);
      setNotice("حُفظت في المفكرة.");
    } catch {
      setError("تعذّر الحفظ في المفكرة.");
    }
    void conversation;
  }

  async function saveToNote(content: string) {
    try {
      const clean = sanitizeContent(content);
      const firstLine = clean.split("\n")[0].trim();
      const title =
        firstLine.length > 0 ? firstLine.slice(0, 60) : "فكرة من الحوار";
      addNote({
        title: sanitizeTitle(title),
        content: clean,
        category: "philosophical",
        color: "amber",
        pinned: false,
      });
      setBottomSheetContent({ title: sanitizeTitle(title), content: clean });
      setBottomSheetOpen(true);
      setNotice("حُفظت في المفكرة كملاحظة.");
    } catch {
      setError("تعذّر الحفظ في المفكرة.");
    }
  }

  const exhausted = !isMember && attemptsLeft !== null && attemptsLeft <= 0;

  const gateOpen = useAppStore((s) => s.gateOpen);
  const closeGate = useAppStore((s) => s.closeGate);

  const handleRenameCommit = (id: string) => {
    renameConversation(id, renameValue);
    if (uid) void renameRemote(uid, id, renameValue);
    setRenaming(null);
  };

  const handleDeleteConversation = (c: Conversation) => {
    removeConversation(c.id);
    if (uid) void deleteRemote(uid, c.id);
  };

  /* ═══ Empty state ═══════════════════════════════════════════════════════════════════════════════════ */
  if (!active) {
    return (
      <div className="mx-auto w-full max-w-4xl px-4 py-8 sm:px-6 sm:py-12">
        <header className="mb-8 text-start">
          <p className="display-latin text-[11px] tracking-[0.28em] text-gold-muted uppercase">
            ASK THE WISE · SANCTUARY DIALOGUE
          </p>
          <h1 className="display-arabic mt-1.5 text-3xl sm:text-4xl font-bold text-ink-1 tracking-tight">
            اسأل الحكيم
          </h1>
          <p className="display-arabic mt-3 text-base leading-relaxed text-ink-2 max-w-2xl">
            اختر فيلسوفاً تفتح معه رسالةً هادئة، أو انتقل بين محادثاتك السابقة. لكل حوارٍ صوته المستقل وذاكرته الخاصة.
          </p>
        </header>

        <h2 className="display-arabic mb-3 text-sm font-semibold tracking-wide text-gold-light">
          اختر فيلسوفك
        </h2>
        <PersonaCards
          selectedId={personaId}
          onSelect={(id) => {
            setActive(createConversation(id).id);
          }}
        />

        <h2 className="display-arabic mb-3 mt-9 text-sm font-semibold tracking-wide text-gold-light">
          أو ابدأ من هنا
        </h2>
        <ul className="flex flex-col gap-2.5">
          {OPENING_QUESTIONS.map((q) => (
            <li key={q}>
              <button
                type="button"
                onClick={() => {
                  const c = createConversation(personaId);
                  setActive(c.id);
                  void send(q, { conversation: c });
                }}
                className="glass w-full min-h-[48px] rounded-2xl px-5 py-3.5 text-start text-[0.95rem] leading-relaxed text-ink-1 transition-all duration-200 hover:border-gold/45 hover:bg-gold/[0.04] active:scale-[0.99]"
              >
                {q}
              </button>
            </li>
          ))}
        </ul>

        {conversations.length > 0 && (
          <ConversationList
            conversations={conversations}
            uid={uid}
            renaming={renaming}
            renameValue={renameValue}
            onOpen={(c) => setActive(c.id)}
            onStartRename={(id, title) => {
              setRenaming(id);
              setRenameValue(title);
            }}
            onRenameChange={setRenameValue}
            onRenameCommit={handleRenameCommit}
            onDelete={handleDeleteConversation}
          />
        )}

        <GateDialog open={gateOpen} onClose={closeGate} remaining={attemptsLeft} />
      </div>
    );
  }

  /* ═══ Multi-conversation AI Workspace ═══════════════════════════════════════════════════════════════ */
  return (
    <div className="mx-auto flex min-h-[calc(100dvh-5rem)] w-full max-w-7xl">
      {/* Desktop Multi-Conversation Sidebar */}
      {sidebarOpen && (
        <aside
          aria-label="سجل المحادثات"
          className="hidden lg:flex w-72 shrink-0 flex-col border-e border-hairline bg-surface-1/70 backdrop-blur-xl"
        >
          <div className="flex items-center justify-between gap-2 border-b border-hairline px-3.5 py-3">
            <button
              type="button"
              onClick={() => setActive(createConversation(personaId).id)}
              className="flex flex-1 items-center justify-center gap-2 rounded-xl border border-gold/35 bg-gold/10 px-3 py-2.5 text-xs font-semibold text-gold-light transition-colors hover:bg-gold/15 min-h-[44px]"
            >
              <MessageSquarePlus className="size-4" aria-hidden="true" />
              <span>محادثة جديدة</span>
            </button>
            <button
              type="button"
              onClick={() => setSidebarOpen(false)}
              aria-label="طي القائمة الجانبية"
              className="flex size-11 shrink-0 items-center justify-center rounded-xl border border-hairline text-ink-3 transition-colors hover:border-gold/40 hover:text-ink-1"
            >
              <PanelRightClose className="size-4" aria-hidden="true" />
            </button>
          </div>

          {/* Quick start with any philosopher */}
          <div className="border-b border-hairline px-3 py-2.5">
            <p className="mb-2 text-[10px] font-semibold tracking-wider text-ink-3 uppercase">
              حوار جديد مع
            </p>
            <div className="flex flex-wrap gap-1.5">
              {PERSONAS.map((p) => (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => setActive(createConversation(p.id).id)}
                  className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] transition-colors min-h-[34px] ${
                    p.id === personaId
                      ? "border-gold/50 bg-gold/10 text-gold-light"
                      : "border-hairline bg-surface-solid/60 text-ink-2 hover:border-gold/35 hover:text-ink-1"
                  }`}
                >
                  <span aria-hidden="true">{p.symbol}</span>
                  <span>{p.nameAr}</span>
                </button>
              ))}
            </div>
          </div>

          <div className="flex-1 overflow-y-auto p-2.5">
            <p className="px-2 pb-1.5 text-[10px] font-semibold tracking-wider text-ink-3 uppercase">
              المحادثات ({conversations.length})
            </p>
            <ul className="flex flex-col gap-1">
              {conversations.map((c) => {
                const cp = getPersona(c.personaId);
                const isSelected = c.id === active.id;
                return (
                  <li
                    key={c.id}
                    className={`group flex items-center gap-1.5 rounded-xl px-2 py-1.5 transition-colors ${
                      isSelected
                        ? "bg-gold/12 border border-gold/30"
                        : "border border-transparent hover:bg-surface-2"
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => setActive(c.id)}
                      className="flex min-w-0 flex-1 items-center gap-2.5 py-1 text-start min-h-[36px]"
                    >
                      <img
                        src={`/images/philosophers/${cp.id}-160.webp`}
                        alt=""
                        width={26}
                        height={26}
                        className="size-6.5 shrink-0 rounded-full border border-gold/30 object-cover"
                      />
                      <span className="min-w-0 flex-1">
                        <span className={`display-arabic block truncate text-xs font-medium ${isSelected ? "text-ink-1" : "text-ink-2"}`}>
                          {c.title}
                        </span>
                        <span className="block truncate text-[10px] text-ink-3">
                          {cp.nameAr}
                        </span>
                      </span>
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDeleteConversation(c)}
                      aria-label={`احذف المحادثة ${c.title}`}
                      className="flex size-8 shrink-0 items-center justify-center rounded-lg text-ink-3 opacity-60 transition-opacity hover:text-gold-light group-hover:opacity-100"
                    >
                      <Trash2 className="size-3.5" />
                    </button>
                  </li>
                );
              })}
            </ul>
          </div>
        </aside>
      )}

      {/* Main Conversation Column */}
      <div className="flex min-w-0 flex-1 flex-col">
        <Header
          persona={persona}
          conversation={active}
          sidebarOpen={sidebarOpen}
          onToggleSidebar={() => setSidebarOpen((v) => !v)}
          onOpenMobileHistory={() => setMobileHistoryOpen(true)}
          conversationCount={conversations.length}
          renaming={renaming}
          renameValue={renameValue}
          onStartRename={() => {
            setRenaming(active.id);
            setRenameValue(active.title);
          }}
          onRenameChange={setRenameValue}
          onRenameCommit={() => handleRenameCommit(active.id)}
          onNew={() => setActive(null)}
          onChangePersona={(id) => {
            setActive(createConversation(id).id);
          }}
        />

        <div
          ref={transcriptRef}
          data-streaming={status === "streaming" ? "1" : "0"}
          data-bubbles={active.messages.length}
          className="mx-auto w-full max-w-3xl flex-1 overflow-y-auto px-4 pb-6"
        >
          <ul className="flex flex-col gap-6 pt-5">
            {active.messages.map((message) => {
              const isUser = message.role === "user";
              const msgPersona = getPersona(message.personaId ?? active.personaId);
              const hasSignature =
                message.content.includes(msgPersona.nameAr) &&
                /(?:—|-|بقلم|من روح)\s*[^\n]*$/.test(message.content.trim());

              return (
                <li
                  key={message.id}
                  className={`flex flex-col ${isUser ? "items-end" : "items-start"}`}
                >
                  {/* User message */}
                  {isUser && (
                    <div
                      dir="auto"
                      className="max-w-[86%] sm:max-w-[78%] rounded-2xl px-5 py-3.5 text-[0.95rem] leading-relaxed bg-surface-2 border border-hairline text-ink-1 shadow-glass-subtle"
                    >
                      <Markdown text={message.content} />
                    </div>
                  )}

                  {/* Assistant message — Philosophical Letter */}
                  {!isUser && (
                    <article className="flex flex-col gap-2.5 mb-2 w-full">
                      <div className="flex items-center gap-2.5 px-1">
                        <img
                          src={`/images/philosophers/${msgPersona.id}-160.webp`}
                          alt=""
                          width={28}
                          height={28}
                          className="size-7 shrink-0 rounded-full border border-gold/40 object-cover"
                        />
                        <div className="min-w-0 flex-1 flex flex-wrap items-baseline gap-x-2">
                          <span className="display-arabic font-bold text-gold-light text-sm">
                            {msgPersona.nameAr}
                          </span>
                          <span className="display-latin text-[10px] tracking-widest text-ink-3 uppercase">
                            {msgPersona.nameEn}
                          </span>
                          <span className="display-arabic text-[11px] text-ink-3">
                            · {msgPersona.epithetAr}
                          </span>
                        </div>
                      </div>

                      <div
                        dir="auto"
                        data-testid="wisdom-response"
                        className="gold-frame rounded-3xl p-5 sm:p-7 text-ink-1 bg-surface-solid border border-gold/25 shadow-xl backdrop-blur-xl"
                      >
                        {message.content.trim().length > 0 ? (
                          <div className="text-[1rem] leading-[2]">
                            <Markdown text={message.content} />
                            {message.complete && !hasSignature && (
                              <p className="display-arabic mt-4 border-t border-hairline pt-3 text-xs text-gold-muted">
                                <span aria-hidden="true">{msgPersona.symbol} </span>
                                — من روح {msgPersona.nameAr}
                              </p>
                            )}
                          </div>
                        ) : (
                          <div className="flex items-center gap-2.5 text-ink-3 py-1">
                            <Sparkles className="size-4 animate-pulse text-gold" />
                            <span className="display-arabic text-sm leading-relaxed text-ink-2">
                              {msgPersona.nameAr} يخطّ رسالته…
                            </span>
                          </div>
                        )}
                      </div>

                      {message.complete && (
                        <ResponseToolbar
                          content={message.content}
                          copied={copiedId === message.id}
                          busy={status === "streaming"}
                          onCopy={() => void copyMessage(message.id, message.content)}
                          onRegenerate={() => {
                            const index = active.messages.findIndex(
                              (m) => m.id === message.id
                            );
                            const prior = active.messages
                              .slice(0, index)
                              .reverse()
                              .find((m) => m.role === "user");
                            if (prior) {
                              void send(prior.content, { replaceMessageId: message.id });
                            }
                          }}
                          onSave={() => void saveToJournal(active, message.content)}
                          onSaveToNote={() => void saveToNote(message.content)}
                        />
                      )}
                    </article>
                  )}
                </li>
              );
            })}
          </ul>
          <div ref={bottomRef} />
        </div>

        {/* Composer — sticky bottom */}
        <div
          className="wisdom-composer sticky bottom-0 z-20 border-t border-hairline bg-surface-solid/95 px-4 py-3.5 backdrop-blur-2xl shadow-[0_-8px_32px_rgba(0,0,0,0.08)]"
          style={{ paddingBottom: "max(0.75rem, env(safe-area-inset-bottom))" }}
        >
          <div className="mx-auto w-full max-w-3xl">
            <QuotaMeter
              remaining={attemptsLeft}
              isMember={isMember}
              loading={authState === "loading"}
            />

            {error && (
              <p role="alert" className="display-arabic mt-2 text-center text-xs text-gold-light">
                {error}
              </p>
            )}
            {notice && (
              <p role="status" className="display-arabic mt-2 text-center text-xs text-ink-3">
                {notice}
              </p>
            )}
            {!online && (
              <p role="status" className="display-arabic mt-2 text-center text-xs text-gold-light">
                لا يوجد اتصال. ما تكتبه يُحفظ على جهازك.
              </p>
            )}

            {/* Quick prompts when composer is empty */}
            {!draft && status === "idle" && active.messages.length === 0 && (
              <div className="mt-3 flex flex-wrap items-center gap-2">
                <p className="me-1 text-[10px] tracking-[0.18em] text-ink-3 uppercase font-medium">
                  اقتراحات
                </p>
                {QUICK_PROMPTS.map((prompt) => (
                  <button
                    key={prompt}
                    type="button"
                    onClick={() => {
                      void send(prompt);
                    }}
                    className="min-h-[44px] px-3.5 py-2 rounded-full border border-hairline bg-surface-1 text-xs text-ink-2 transition-all duration-200 hover:border-gold/45 hover:text-gold-light hover:bg-gold/[0.05]"
                  >
                    {prompt}
                  </button>
                ))}
              </div>
            )}

            <form
              onSubmit={(e) => {
                e.preventDefault();
                void send();
              }}
              className="mt-3 flex items-end gap-2"
            >
              <label htmlFor="wisdom-input" className="sr-only">
                اسأل الحكيم
              </label>
              <textarea
                maxLength={4000}
                id="wisdom-input"
                data-testid="wisdom-input"
                ref={inputRef}
                rows={1}
                dir="auto"
                value={draft}
                disabled={status === "streaming"}
                onChange={(e) => {
                  setDraft(e.target.value);
                  e.target.style.height = "auto";
                  e.target.style.height = `${Math.min(e.target.scrollHeight, 160)}px`;
                }}
                onKeyDown={(e) => {
                  if (e.key === "Enter" && !e.shiftKey) {
                    e.preventDefault();
                    void send();
                  }
                }}
                placeholder={`اكتب رسالتك إلى ${persona.nameAr}…`}
                className="field max-h-40 flex-1 resize-none py-3.5 text-[0.95rem] leading-relaxed disabled:opacity-50 min-h-[44px]"
              />
              <button
                type="submit"
                data-testid="wisdom-send"
                disabled={status === "streaming" || !draft.trim()}
                aria-label="أرسل"
                className="flex size-11 shrink-0 items-center justify-center rounded-full bg-gold text-black shadow-md transition-transform duration-300 hover:scale-105 active:scale-95 disabled:opacity-35 disabled:cursor-not-allowed min-h-[44px] min-w-[44px]"
              >
                <span className="sr-only">أرسل</span>
                <svg viewBox="0 0 24 24" className="size-4" fill="none" aria-hidden="true">
                  <path d="M12 19V5m0 0-6 6m6-6 6 6" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
                </svg>
              </button>
            </form>

            <p className="mt-2 text-center text-[11px] text-ink-3">
              {AI_DISCLOSURE_AR}
            </p>

            {exhausted && (
              <button type="button" onClick={openGate} className="mt-3 w-full py-3 btn-gold">
                <span>أنشئ حساباً — 14 يوماً بلا حدود</span>
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Mobile Conversations Slide-Over Drawer */}
      {mobileHistoryOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="سجل المحادثات"
          className="fixed inset-0 z-50 flex lg:hidden"
        >
          <div
            className="absolute inset-0 bg-black/60 backdrop-blur-sm"
            onClick={() => setMobileHistoryOpen(false)}
          />
          <div className="relative z-10 flex h-full w-80 max-w-[85vw] flex-col border-e border-hairline bg-surface-solid p-4 shadow-2xl">
            <div className="flex items-center justify-between border-b border-hairline pb-3">
              <h2 className="display-arabic text-sm font-bold text-gold-light">
                محادثاتك ({conversations.length})
              </h2>
              <button
                type="button"
                onClick={() => setMobileHistoryOpen(false)}
                aria-label="إغلاق"
                className="flex size-10 items-center justify-center rounded-full border border-hairline text-ink-3 hover:text-ink-1"
              >
                <X className="size-4" />
              </button>
            </div>
            <button
              type="button"
              onClick={() => {
                setActive(createConversation(personaId).id);
                setMobileHistoryOpen(false);
              }}
              className="mt-3 flex items-center justify-center gap-2 rounded-xl border border-gold/40 bg-gold/10 px-4 py-2.5 text-xs font-semibold text-gold-light min-h-[44px]"
            >
              <MessageSquarePlus className="size-4" />
              <span>محادثة جديدة</span>
            </button>
            <ul className="mt-3 flex flex-1 flex-col gap-1.5 overflow-y-auto">
              {conversations.map((c) => {
                const cp = getPersona(c.personaId);
                return (
                  <li key={c.id} className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => {
                        setActive(c.id);
                        setMobileHistoryOpen(false);
                      }}
                      className={`flex min-w-0 flex-1 items-center gap-2.5 rounded-xl px-3 py-2 text-start min-h-[44px] ${
                        c.id === active.id
                          ? "bg-gold/12 border border-gold/30 text-ink-1"
                          : "text-ink-2 hover:bg-surface-2"
                      }`}
                    >
                      <img
                        src={`/images/philosophers/${cp.id}-160.webp`}
                        alt=""
                        width={26}
                        height={26}
                        className="size-6 shrink-0 rounded-full object-cover"
                      />
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-xs font-medium">{c.title}</span>
                        <span className="block truncate text-[10px] text-ink-3">{cp.nameAr}</span>
                      </span>
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDeleteConversation(c)}
                      aria-label={`احذف ${c.title}`}
                      className="flex size-10 shrink-0 items-center justify-center rounded-lg text-ink-3 hover:text-gold-light"
                    >
                      <Trash2 className="size-3.5" />
                    </button>
                  </li>
                );
              })}
            </ul>
          </div>
        </div>
      )}

      <GateDialog open={gateOpen} onClose={closeGate} remaining={attemptsLeft} />

      <BottomSheet
        open={bottomSheetOpen}
        onClose={() => setBottomSheetOpen(false)}
        headerTitle="تم الحفظ في المفكرة"
        headerIcon={<BookOpen className="size-5" />}
      >
        <div className="flex flex-col gap-4">
          <div className="bg-surface-1 rounded-xl p-4 border border-hairline">
            <h4 className="display-arabic font-bold text-ink-1 text-sm mb-1">
              {bottomSheetContent?.title}
            </h4>
            <p className="display-arabic text-ink-2 text-xs leading-relaxed">
              {bottomSheetContent?.content}
            </p>
          </div>
          <div className="flex items-center justify-end gap-2 pt-4 border-t border-hairline">
            <button
              type="button"
              onClick={() => {
                setBottomSheetOpen(false);
                void router.push("/journal");
              }}
              className="btn-gold px-6 py-2.5 text-sm font-semibold"
            >
              افتح في المفكرة
            </button>
          </div>
        </div>
      </BottomSheet>
    </div>
  );
}

/**
 * Toolbar under every completed assistant reply:
 * Copy • Save to tracker • Save to journal • Regenerate • Quote link
 */
function ResponseToolbar({
  content,
  copied,
  busy,
  onCopy,
  onRegenerate,
  onSave,
  onSaveToNote,
}: {
  content: string;
  copied: boolean;
  busy: boolean;
  onCopy: () => void;
  onRegenerate: () => void;
  onSave: () => void;
  onSaveToNote: () => void;
}) {
  const [open, setOpen] = useState(false);

  return (
    <div className="mt-1.5 flex flex-wrap items-center gap-1.5 ps-1">
      <ActionButton label={copied ? "نُسخ" : "نسخ الرد"} onClick={onCopy} active={copied}>
        {copied ? <Check className="size-3.5" /> : <Copy className="size-3.5" />}
      </ActionButton>

      <ActionButton label="احفظ في المفكرة" onClick={onSave}>
        <BookOpen className="size-3.5" />
      </ActionButton>

      <ActionButton label="احفظ كملاحظة في المفكرة" onClick={onSaveToNote}>
        <Sparkles className="size-3.5" />
      </ActionButton>

      <ActionButton label="إعادة الصياغة" onClick={onRegenerate} disabled={busy}>
        <RefreshCw className="size-3.5" />
      </ActionButton>

      <ActionButton
        label="اجعلها بطاقة اقتباس"
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
      >
        <Quote className="size-3.5" />
      </ActionButton>

      {open && (
        <span className="display-arabic flex items-center gap-1.5 text-[0.75rem] text-ink-3">
          <span className="max-w-[14rem] truncate">{content.slice(0, 40)}…</span>
          <Link
            href="/quotes"
            className="text-gold-light underline underline-offset-2 transition-colors hover:text-gold"
            onClick={() => setOpen(false)}
          >
            إلى الأرشيف
          </Link>
        </span>
      )}
    </div>
  );
}

function ActionButton({
  children,
  label,
  onClick,
  disabled,
  active,
}: {
  children: React.ReactNode;
  label: string;
  onClick: () => void;
  disabled?: boolean;
  active?: boolean;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      aria-label={label}
      title={label}
      className={`flex size-9 items-center justify-center rounded-full border transition-colors disabled:opacity-30 ${
        active
          ? "border-gold/50 text-gold-light bg-gold/10"
          : "border-hairline text-ink-3 hover:border-gold/40 hover:text-ink-1 bg-surface-1"
      }`}
    >
      {children}
    </button>
  );
}

function Header({
  persona,
  conversation,
  sidebarOpen,
  onToggleSidebar,
  onOpenMobileHistory,
  conversationCount,
  renaming,
  renameValue,
  onStartRename,
  onRenameChange,
  onRenameCommit,
  onNew,
  onChangePersona,
}: {
  persona: ReturnType<typeof getPersona>;
  conversation: Conversation;
  sidebarOpen: boolean;
  onToggleSidebar: () => void;
  onOpenMobileHistory: () => void;
  conversationCount: number;
  renaming: string | null;
  renameValue: string;
  onStartRename: () => void;
  onRenameChange: (v: string) => void;
  onRenameCommit: () => void;
  onNew: () => void;
  onChangePersona: (id: string) => void;
}) {
  const [pickerOpen, setPickerOpen] = useState(false);

  return (
    <header className="sticky top-0 z-30 border-b border-hairline bg-surface-solid/90 backdrop-blur-xl">
      <div className="mx-auto flex w-full max-w-3xl items-center gap-2.5 px-4 py-3">
        {!sidebarOpen && (
          <button
            type="button"
            onClick={onToggleSidebar}
            aria-label="إظهار قائمة المحادثات"
            className="hidden lg:flex size-10 shrink-0 items-center justify-center rounded-full border border-hairline text-ink-3 transition-colors hover:border-gold/40 hover:text-ink-1"
          >
            <PanelRightOpen className="size-4" />
          </button>
        )}

        <button
          type="button"
          onClick={onOpenMobileHistory}
          aria-label="سجل المحادثات"
          className="flex lg:hidden size-10 shrink-0 items-center justify-center rounded-full border border-hairline text-ink-3 transition-colors hover:border-gold/40 hover:text-ink-1"
        >
          <History className="size-4" />
          <span className="sr-only">{conversationCount}</span>
        </button>

        <button
          type="button"
          onClick={onNew}
          aria-label="محادثة جديدة"
          title="محادثة جديدة"
          className="flex size-10 shrink-0 items-center justify-center rounded-full border border-hairline text-ink-3 transition-colors hover:border-gold/40 hover:text-ink-1"
        >
          <MessageSquarePlus className="size-4" />
        </button>

        <div className="min-w-0 flex-1">
          {renaming === conversation.id ? (
            <input
              value={renameValue}
              onChange={(e) => onRenameChange(e.target.value)}
              onBlur={onRenameCommit}
              onKeyDown={(e) => {
                if (e.key === "Enter") onRenameCommit();
                if (e.key === "Escape") setPickerOpen(false);
              }}
              autoFocus
              aria-label="اسم المحادثة"
              className="w-full border-b border-gold/40 bg-transparent pb-0.5 text-sm text-ink-1 outline-none"
            />
          ) : (
            <button
              type="button"
              onClick={onStartRename}
              aria-label={`إعادة تسمية المحادثة: ${conversation.title}`}
              className="block max-w-full truncate text-start text-sm font-medium text-ink-1"
            >
              {conversation.title}
            </button>
          )}
          <button
            type="button"
            onClick={() => setPickerOpen((v) => !v)}
            aria-expanded={pickerOpen}
            aria-haspopup="dialog"
            className="display-arabic mt-0.5 flex items-center gap-1.5 text-xs text-ink-3 transition-colors hover:text-gold-light"
          >
            <span aria-hidden="true">{persona.symbol}</span>
            <span>{persona.nameAr}</span>
            <span className="text-ink-3/70">· بدّل الفيلسوف</span>
          </button>
        </div>
      </div>

      {pickerOpen && (
        <div className="mx-auto w-full max-w-3xl px-4 pb-4">
          <p className="display-arabic mb-2.5 text-xs text-ink-3">
            اختيار فيلسوف آخر يبدأ رسالة جديدة مستقلة، لتبقى محادثاتك منظمة لكل حكيم.
          </p>
          <PersonaCards
            compact
            selectedId={conversation.personaId}
            onSelect={(id) => {
              setPickerOpen(false);
              onChangePersona(id);
            }}
          />
          <button
            type="button"
            onClick={() => setPickerOpen(false)}
            className="mt-3 w-full text-center text-xs text-ink-3 hover:text-ink-1"
          >
            إغلاق
          </button>
        </div>
      )}
    </header>
  );
}

function ConversationList({
  conversations,
  uid,
  renaming,
  renameValue,
  onOpen,
  onStartRename,
  onRenameChange,
  onRenameCommit,
  onDelete,
}: {
  conversations: Conversation[];
  uid: string | null;
  renaming: string | null;
  renameValue: string;
  onOpen: (c: Conversation) => void;
  onStartRename: (id: string, title: string) => void;
  onRenameChange: (v: string) => void;
  onRenameCommit: (id: string) => void;
  onDelete: (c: Conversation) => void;
}) {
  if (conversations.length === 0) return null;

  return (
    <section className="mt-10">
      <h2 className="display-arabic mb-3 text-sm font-semibold text-gold-light">
        محادثاتك ({conversations.length})
      </h2>
      <ul className="grid grid-cols-1 gap-2 sm:grid-cols-2">
        {conversations.map((c) => {
          const cp = getPersona(c.personaId);
          return (
            <li key={c.id} className="glass flex items-center gap-2.5 rounded-2xl px-3.5 py-2.5">
              <img
                src={`/images/philosophers/${cp.id}-160.webp`}
                alt=""
                width={32}
                height={32}
                className="size-8 shrink-0 rounded-full border border-gold/30 object-cover"
              />
              {renaming === c.id ? (
                <input
                  value={renameValue}
                  onChange={(e) => onRenameChange(e.target.value)}
                  onBlur={() => onRenameCommit(c.id)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") onRenameCommit(c.id);
                  }}
                  autoFocus
                  aria-label="اسم المحادثة"
                  className="min-w-0 flex-1 border-b border-gold/40 bg-transparent text-sm text-ink-1 outline-none"
                />
              ) : (
                <button
                  type="button"
                  onClick={() => onOpen(c)}
                  className="min-w-0 flex-1 text-start"
                >
                  <span className="display-arabic block truncate text-sm text-ink-1">
                    {c.title}
                  </span>
                  <span className="block truncate text-[11px] text-ink-3">
                    {cp.nameAr}
                  </span>
                </button>
              )}
              <button
                type="button"
                onClick={() => onStartRename(c.id, c.title)}
                aria-label={`إعادة تسمية ${c.title}`}
                className="text-xs text-ink-3 hover:text-gold-light px-1.5 py-1"
              >
                تسمية
              </button>
              <button
                type="button"
                onClick={() => onDelete(c)}
                aria-label={`حذف ${c.title}`}
                className="flex size-8 items-center justify-center rounded-full text-ink-3 hover:text-gold-light"
              >
                <Trash2 className="size-3.5" />
              </button>
            </li>
          );
        })}
      </ul>
      {!uid && (
        <p className="display-arabic mt-3 text-xs leading-relaxed text-ink-3">
          محادثاتك محفوظة على هذا الجهاز. أنشئ حساباً لتحملها معك إلى أي جهاز آخر.
        </p>
      )}
    </section>
  );
}

export default WisdomChat;
