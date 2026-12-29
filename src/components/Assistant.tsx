"use client";

import { useEffect, useRef, useState } from "react";
import { Check, Loader2, Mic, Send, Sparkles, X } from "lucide-react";
import clsx from "clsx";
import { usePlan } from "@/lib/store";
import type { Status } from "@/lib/types";

type Message = { role: "user" | "assistant"; content: string };

type Proposal = {
  id: string;
  kind: string;
  summary: string;
  detail?: string;
  args: Record<string, unknown>;
};

function Bold({ text }: { text: string }) {
  const parts = text.split(/(\*\*[^*]+\*\*)/g);
  return (
    <>
      {parts.map((part, index) =>
        part.startsWith("**") && part.endsWith("**") ? (
          <strong key={index} className="font-semibold">
            {part.slice(2, -2)}
          </strong>
        ) : (
          <span key={index}>{part}</span>
        ),
      )}
    </>
  );
}

function RichText({ text }: { text: string }) {
  const lines = text.split("\n");
  return (
    <div className="space-y-1">
      {lines.map((line, index) => {
        const trimmed = line.trim();
        if (!trimmed) return <div key={index} className="h-1.5" />;
        const bullet = /^[-*•]\s+/.test(trimmed);
        return (
          <p key={index} className={bullet ? "flex gap-1.5" : undefined}>
            {bullet ? <span className="mt-[1px] shrink-0">•</span> : null}
            <span>
              <Bold text={bullet ? trimmed.replace(/^[-*•]\s+/, "") : trimmed} />
            </span>
          </p>
        );
      })}
    </div>
  );
}

const suggestions = [
  "What is off target right now?",
  "Brief me on Q1 across all departments.",
  "Which departments haven't updated this quarter?",
];

export function Assistant({
  variant = "overlay",
}: {
  variant?: "overlay" | "sidebar";
}) {
  const passcode = usePlan((state) => state.passcode);
  const activeDepartment = usePlan((state) => state.activeDepartment);
  const update = usePlan((state) => state.update);
  const [open, setOpen] = useState(false);
  const [messages, setMessages] = useState<Message[]>([]);
  const [proposals, setProposals] = useState<Proposal[]>([]);
  const [notice, setNotice] = useState<string | null>(null);
  const [input, setInput] = useState("");
  const [options, setOptions] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [listening, setListening] = useState(false);
  const [transcribing, setTranscribing] = useState(false);
  const [secondsLeft, setSecondsLeft] = useState(300);
  const [quarter, setQuarter] = useState("1");
  const scrollRef = useRef<HTMLDivElement>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const recorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const timerRef = useRef<number | null>(null);
  const countdownRef = useRef<number | null>(null);
  const noticeTimer = useRef<number | null>(null);

  const flash = (text: string) => {
    setNotice(text);
    if (noticeTimer.current) window.clearTimeout(noticeTimer.current);
    noticeTimer.current = window.setTimeout(() => setNotice(null), 3200);
  };

  const send = async (text: string) => {
    const clean = text.trim();
    if (!clean || busy || !passcode) return;
    setError(null);
    setBusy(true);
    setInput("");
    setOptions([]);
    setNotice(null);
    // A pending proposal belongs to the previous turn. Sending a new message
    // discards anything not yet applied; applied cards are removed on click.
    setProposals([]);
    // Drop the canned "I have prepared…" lines from history; they make the
    // model repeat the same proposal on the next turn.
    const history = messages.filter(
      (message) =>
        !(
          message.role === "assistant" &&
          message.content.startsWith("I have prepared")
        ),
    );
    const next = [...history, { role: "user" as const, content: clean }];
    setMessages(next);

    try {
      const response = await fetch("/api/agent", {
        method: "POST",
        headers: {
          "x-plan-passcode": passcode,
          "content-type": "application/json",
        },
        body: JSON.stringify({
          messages: next,
          quarter,
          departmentId: activeDepartment,
          mode: "chat",
        }),
      });

      if (response.status === 503) {
        setError("The AI is not configured yet. Add OPENROUTER_API_KEY in Vercel.");
        setBusy(false);
        return;
      }
      if (!response.ok) {
        setError("The assistant could not answer. Try again.");
        setBusy(false);
        return;
      }

      const data = (await response.json()) as {
        reply: string;
        proposals: Proposal[];
        options?: string[];
      };
      setMessages((items) => [
        ...items,
        { role: "assistant", content: data.reply || "…" },
      ]);
      setProposals((items) => [...items, ...(data.proposals ?? [])]);
      setOptions(data.options ?? []);
    } catch {
      setError("The assistant could not answer. Try again.");
    } finally {
      setBusy(false);
    }
  };

  const apply = async (proposal: Proposal) => {
    const args = proposal.args as Record<string, string | number | null>;

    if (proposal.kind === "submit_feedback") {
      try {
        const response = await fetch("/api/feedback", {
          method: "POST",
          headers: {
            "x-plan-passcode": passcode ?? "",
            "content-type": "application/json",
          },
          body: JSON.stringify({
            kind: args.kind,
            title: args.title,
            details: args.details,
            page: "assistant",
          }),
        });
        if (!response.ok) {
          setError("Could not send that feedback. Try again.");
          return;
        }
        const data = (await response.json()) as {
          item?: { aiReply?: string; title?: string };
        };
        setProposals((items) => items.filter((item) => item.id !== proposal.id));
        flash("Feedback sent");
        setMessages((items) => [
          ...items,
          {
            role: "assistant",
            content:
              data.item?.aiReply ??
              `Feedback sent: "${data.item?.title ?? args.title}".`,
          },
        ]);
      } catch {
        setError("Could not send that feedback. Try again.");
      }
      return;
    }

    update((draft) => {
      const objective = draft.objectives.find(
        (item) => item.id === args.objectiveId,
      );

      if (proposal.kind === "set_kr_metric" && objective) {
        const kr = objective.keyResults.find((item) => item.id === args.krId);
        if (kr) kr.metric = args.metric as never;
      }
      if (proposal.kind === "set_kr_health" && objective) {
        const kr = objective.keyResults.find((item) => item.id === args.krId);
        if (kr) kr.health = args.health as never;
      }
      if (proposal.kind === "set_initiative_status" && objective) {
        const action = objective.keyResults
          .flatMap((kr) => kr.actions)
          .find((item) => item.id === args.actionId);
        if (action) action.status = args.status as Status;
      }
      if (proposal.kind === "write_update" && objective) {
        const quarter = String(args.quarter);
        const text = String(args.text);
        if (args.actionId) {
          const action = objective.keyResults
            .flatMap((kr) => kr.actions)
            .find((item) => item.id === args.actionId);
          if (action) {
            action.updates ??= {};
            action.updates[quarter as "1"] = text;
          }
        } else if (args.krId) {
          const kr = objective.keyResults.find((item) => item.id === args.krId);
          if (kr) {
            kr.updates ??= {};
            kr.updates[quarter as "1"] = text;
          }
        } else {
          objective.updates ??= {};
          objective.updates[quarter as "1"] = text;
        }
      }
      if (proposal.kind === "clear_updates" && objective) {
        const quarter = String(args.quarter) as "1" | "2" | "3" | "4";
        const clear = (item: { updates?: Partial<Record<"1" | "2" | "3" | "4", string>> }) => {
          if (item.updates) delete item.updates[quarter];
        };
        if (args.actionId) {
          const kr = objective.keyResults.find((item) =>
            item.actions.some((action) => action.id === args.actionId),
          );
          const action = kr?.actions.find((item) => item.id === args.actionId);
          if (action) clear(action);
        } else if (args.krId) {
          const kr = objective.keyResults.find((item) => item.id === args.krId);
          if (kr) clear(kr);
        } else {
          clear(objective);
          if (Boolean(args.deep)) {
            objective.keyResults.forEach((kr) => {
              clear(kr);
              kr.actions.forEach(clear);
            });
          }
        }
      }
      if (proposal.kind === "create_key_result" && objective) {
        const start = typeof args.start === "number" ? args.start : null;
        const target = typeof args.target === "number" ? args.target : null;
        objective.keyResults.push({
          id: crypto.randomUUID(),
          title: String(args.title),
          due: String(args.due),
          actions: [],
          ...(start !== null && target !== null
            ? {
                metric: {
                  start,
                  current: start,
                  target,
                  unit: args.unit ? String(args.unit) : undefined,
                },
              }
            : {}),
        });
      }
      if (proposal.kind === "create_initiative" && objective) {
        const kr = objective.keyResults.find((item) => item.id === args.krId);
        if (kr) {
          kr.actions.push({
            id: crypto.randomUUID(),
            title: String(args.title),
            start: String(args.start),
            end: String(args.end),
            status: "not-started",
          });
        }
      }
      if (proposal.kind === "create_department_objective") {
        draft.objectives.push({
          id: crypto.randomUUID(),
          title: String(args.title),
          color: "slate",
          quarter: 0,
          companyId: String(args.companyId),
          departmentId: String(args.departmentId),
          keyResults: [],
        });
      }
    });
    setProposals((items) => items.filter((item) => item.id !== proposal.id));
    flash("Applied");
  };

  const stopRecording = () => {
    recorderRef.current?.stop();
    recorderRef.current = null;
    setListening(false);
    if (timerRef.current) {
      window.clearTimeout(timerRef.current);
      timerRef.current = null;
    }
    if (countdownRef.current) {
      window.clearInterval(countdownRef.current);
      countdownRef.current = null;
    }
    setSecondsLeft(300);
  };

  const transcribeBlob = async (blob: Blob) => {
    setTranscribing(true);
    setError(null);
    try {
      const base64 = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(String(reader.result).split(",")[1] ?? "");
        reader.onerror = () => reject(new Error("read"));
        reader.readAsDataURL(blob);
      });

      const format = blob.type.includes("mp4")
        ? "m4a"
        : blob.type.includes("ogg")
          ? "ogg"
          : "webm";

      const response = await fetch("/api/transcribe", {
        method: "POST",
        headers: {
          "x-plan-passcode": passcode ?? "",
          "content-type": "application/json",
        },
        body: JSON.stringify({ audio: base64, format }),
      });

      if (response.status === 503) {
        setError("Speech-to-text is not configured yet. Add OPENROUTER_API_KEY in Vercel.");
        return;
      }
      if (!response.ok) {
        setError("Could not transcribe that. Try again.");
        return;
      }

      const data = (await response.json()) as { text?: string };
      if (data.text) {
        setInput("");
        void send(data.text);
      } else {
        setError("I could not hear anything. Try again.");
      }
    } catch {
      setError("Could not transcribe that. Try again.");
    } finally {
      setTranscribing(false);
    }
  };

  const startVoice = async () => {
    if (listening) {
      stopRecording();
      return;
    }
    if (transcribing) return;
    if (!navigator.mediaDevices?.getUserMedia) {
      setError("Recording is not supported in this browser.");
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const recorder = new MediaRecorder(stream, {
        audioBitsPerSecond: 32_000,
      });
      chunksRef.current = [];
      recorder.ondataavailable = (event) => {
        if (event.data.size) chunksRef.current.push(event.data);
      };
      recorder.onstop = () => {
        stream.getTracks().forEach((track) => track.stop());
        const blob = new Blob(chunksRef.current, {
          type: recorder.mimeType || "audio/webm",
        });
        if (blob.size > 0) void transcribeBlob(blob);
      };
      recorder.start();
      recorderRef.current = recorder;
      setError(null);
      setListening(true);
      setSecondsLeft(300);

      let remaining = 300;
      countdownRef.current = window.setInterval(() => {
        remaining -= 1;
        setSecondsLeft(Math.max(remaining, 0));
        if (remaining <= 0) stopRecording();
      }, 1000);
      timerRef.current = window.setTimeout(() => stopRecording(), 300_000);
    } catch {
      setError("Microphone permission denied. Allow the microphone for this site.");
    }
  };

  useEffect(() => {
    const handler = (event: Event) => {
      const detail = (
        event as CustomEvent<{ prompt?: string; quarter?: string }>
      ).detail;
      setOpen(true);
      if (detail?.quarter) setQuarter(detail.quarter);
      if (detail?.prompt) void send(detail.prompt);
    };
    window.addEventListener("okr:assistant", handler);
    return () => window.removeEventListener("okr:assistant", handler);
  });

  useEffect(() => {
    scrollRef.current?.scrollTo({ top: scrollRef.current.scrollHeight });
  }, [messages, proposals, busy]);

  useEffect(() => {
    const el = textareaRef.current;
    if (!el) return;
    el.style.height = "auto";
    el.style.height = `${Math.min(el.scrollHeight, 120)}px`;
    el.style.overflowY = el.scrollHeight > 120 ? "auto" : "hidden";
  }, [input]);

  return (
    <>
      {!open ? (
        <button
          type="button"
          onClick={() => setOpen(true)}
          className="fixed bottom-24 right-4 z-40 flex items-center gap-2 rounded-full bg-ink px-4 py-3 text-[13px] font-medium text-sheet shadow-[0_10px_30px_rgba(21,24,26,0.25)] md:bottom-6"
        >
          <Sparkles size={15} /> Ask
        </button>
      ) : null}

      {open ? (
        <div
          className={
            variant === "sidebar"
              ? "flex h-full w-[400px] shrink-0 flex-col border-l border-rule bg-sheet xl:w-[440px]"
              : "fixed inset-0 z-[80] flex flex-col bg-sheet md:inset-auto md:right-4 md:bottom-4 md:h-[640px] md:w-[430px] md:rounded-[6px] md:border md:border-rule md:shadow-[0_24px_60px_rgba(21,24,26,0.28)]"
          }
        >
          <div className="flex items-center gap-2 border-b border-rule px-4 py-3">
            <Sparkles size={15} />
            <span className="text-[13.5px] font-semibold">Assistant</span>
            <span className="font-mono text-[10px] text-muted">proposes, you confirm</span>
            <button
              type="button"
              onClick={() => setOpen(false)}
              aria-label="Close assistant"
              className="ml-auto p-1 text-muted"
            >
              <X size={16} />
            </button>
          </div>

          <div ref={scrollRef} className="min-h-0 flex-1 overflow-y-auto px-4 py-3">
            {messages.length === 0 ? (
              <div>
                <p className="text-[12.5px] leading-relaxed text-muted">
                  Ask about the plan, or tell me what changed and I will prepare the edit
                  for you to confirm.
                </p>
                <div className="mt-3 space-y-1.5">
                  {suggestions.map((suggestion) => (
                    <button
                      key={suggestion}
                      type="button"
                      onClick={() => void send(suggestion)}
                      className="block w-full border border-rule px-2.5 py-2 text-left text-[12px] text-muted hover:text-ink"
                    >
                      {suggestion}
                    </button>
                  ))}
                </div>
              </div>
            ) : null}

            <div className="space-y-3">
              {messages.map((message, index) => (
                <div
                  key={`${message.role}-${index}`}
                  className={clsx(
                    "max-w-[92%] px-3 py-2 text-[13px] leading-relaxed",
                    message.role === "user"
                      ? "ml-auto whitespace-pre-wrap bg-ink text-sheet"
                      : "border border-rule bg-paper text-ink",
                  )}
                >
                  {message.role === "user" ? (
                    message.content
                  ) : (
                    <RichText text={message.content} />
                  )}
                </div>
              ))}

              {options.length > 0 && !busy ? (
                <div className="flex flex-wrap gap-1.5">
                  {options.map((option) => (
                    <button
                      key={option}
                      type="button"
                      onClick={() => {
                        setOptions([]);
                        void send(option);
                      }}
                      className="border border-ink/30 bg-sheet px-3 py-1.5 text-[12.5px] font-medium hover:bg-paper"
                    >
                      {option}
                    </button>
                  ))}
                  <button
                    type="button"
                    onClick={() => {
                      setOptions([]);
                      textareaRef.current?.focus();
                    }}
                    className="border border-rule px-3 py-1.5 text-[12.5px] text-muted hover:text-ink"
                  >
                    Other…
                  </button>
                </div>
              ) : null}

              {proposals.map((proposal) => (
                <div key={proposal.id} className="border border-rule bg-paper p-3">
                  <p className="font-mono text-[9px] uppercase tracking-[0.04em] text-muted">
                    proposed change
                  </p>
                  <p className="mt-1 text-[12.5px] leading-relaxed">{proposal.summary}</p>
                  {proposal.detail ? (
                    <>
                      <p className="mt-2 font-mono text-[9px] uppercase tracking-[0.04em] text-muted/70">
                        Text to save
                      </p>
                      <p className="mt-1 whitespace-pre-wrap border-l-2 border-rule pl-2.5 text-[12.5px] leading-relaxed text-muted">
                        {proposal.detail}
                      </p>
                    </>
                  ) : null}
                  <div className="mt-2 flex gap-2">
                    <button
                      type="button"
                      onClick={() => void apply(proposal)}
                      className="h-7 bg-ink px-3 text-[11.5px] font-medium text-sheet"
                    >
                      Apply
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setProposals((items) =>
                          items.filter((item) => item.id !== proposal.id),
                        );
                        flash("Discarded");
                      }}
                      className="h-7 border border-rule px-3 text-[11.5px] text-muted"
                    >
                      Discard
                    </button>
                  </div>
                </div>
              ))}

              {busy ? (
                <p className="flex items-center gap-2 text-[12px] text-muted">
                  <Loader2 size={13} className="animate-spin" /> Thinking
                </p>
              ) : null}

              {error ? (
                <p className="border border-rule bg-accent-soft/40 px-2.5 py-2 text-[11.5px] text-accent">
                  {error}
                </p>
              ) : null}
            </div>
          </div>

          <div className="border-t border-rule p-3">
            {notice ? (
              <p className="mb-2 flex items-center gap-1.5 font-mono text-[10.5px] text-[#4F6B4A]">
                <Check size={12} /> {notice}
              </p>
            ) : null}
            <div className="flex items-end gap-2">
              <textarea
                ref={textareaRef}
                value={input}
                onChange={(event) => setInput(event.target.value)}
                onKeyDown={(event) => {
                  if (event.key === "Enter" && !event.shiftKey) {
                    event.preventDefault();
                    void send(input);
                  }
                }}
                rows={1}
                placeholder="Ask, or say what changed…"
                className="max-h-[120px] min-h-[46px] flex-1 resize-none overflow-hidden border border-rule bg-sheet px-2.5 py-2 text-[13px] leading-[20px] focus:border-ink/40 focus:outline-none"
              />
              <button
                type="button"
                onClick={() => void startVoice()}
                disabled={transcribing}
                aria-label={listening ? "Stop dictating" : "Dictate"}
                className={clsx(
                  "flex size-9 shrink-0 items-center justify-center border disabled:opacity-60",
                  listening
                    ? "border-accent bg-accent-soft text-accent"
                    : "border-rule text-muted",
                )}
              >
                {transcribing ? (
                  <Loader2 size={15} className="animate-spin" />
                ) : (
                  <Mic size={15} />
                )}
              </button>
              <button
                type="button"
                onClick={() => void send(input)}
                disabled={busy || !input.trim()}
                aria-label="Send"
                className="flex size-9 shrink-0 items-center justify-center bg-ink text-sheet disabled:opacity-40"
              >
                <Send size={15} />
              </button>
            </div>
            {listening ? (
              <div className="mt-2">
                <div className="flex items-center gap-2 font-mono text-[11.5px] font-semibold text-accent">
                  <span className="inline-block size-2 animate-pulse rounded-full bg-accent" />
                  Recording — {Math.floor(secondsLeft / 60)}:
                  {String(secondsLeft % 60).padStart(2, "0")} left
                </div>
                <div className="mt-1 h-[3px] w-full bg-rule">
                  <div
                    className="h-full bg-accent transition-[width] duration-1000 ease-linear"
                    style={{ width: `${(secondsLeft / 300) * 100}%` }}
                  />
                </div>
                <p className="mt-1 font-mono text-[10px] text-muted">
                  Tap the microphone to stop and send. It sends itself at zero.
                </p>
              </div>
            ) : transcribing ? (
              <p className="mt-1.5 font-mono text-[10px] text-muted">
                Transcribing and sending to the assistant…
              </p>
            ) : null}
          </div>
        </div>
      ) : null}
    </>
  );
}
