"use client";

import { useState } from "react";
import { Lightbulb, Loader2, MessageSquarePlus, TriangleAlert, X } from "lucide-react";
import clsx from "clsx";
import { usePlan } from "@/lib/store";

type Kind = "problem" | "idea";

interface FeedbackItem {
  id: string;
  kind: Kind;
  title: string;
  details: string;
  page?: string;
  year?: number;
  department?: string;
  role?: string;
  createdAt: string;
  status: "new" | "planned" | "done";
  aiReply?: string;
}

const field =
  "w-full rounded-[2px] border border-rule bg-sheet px-3 py-2.5 text-[13px] leading-relaxed text-ink placeholder:text-muted/40 focus:border-ink/40 focus:outline-none";

export function FeedbackButton({ compact = false }: { compact?: boolean }) {
  const passcode = usePlan((state) => state.passcode);
  const [open, setOpen] = useState(false);
  const [tab, setTab] = useState<"send" | "recent">("send");
  const [kind, setKind] = useState<Kind>("problem");
  const [title, setTitle] = useState("");
  const [details, setDetails] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [sent, setSent] = useState<FeedbackItem | null>(null);
  const [items, setItems] = useState<FeedbackItem[]>([]);
  const [loading, setLoading] = useState(false);

  const loadItems = async () => {
    if (!passcode) return;
    setLoading(true);
    try {
      const response = await fetch("/api/feedback", {
        headers: { "x-plan-passcode": passcode },
        cache: "no-store",
      });
      if (response.ok) {
        const data = (await response.json()) as { items: FeedbackItem[] };
        setItems(data.items ?? []);
      }
    } catch {
      // keep the last list
    } finally {
      setLoading(false);
    }
  };

  const submit = async () => {
    if (!passcode || busy) return;
    if (!title.trim() || !details.trim()) {
      setError("Add a title and a short description.");
      return;
    }
    setBusy(true);
    setError(null);
    try {
      const response = await fetch("/api/feedback", {
        method: "POST",
        headers: {
          "x-plan-passcode": passcode,
          "content-type": "application/json",
        },
        body: JSON.stringify({
          kind,
          title,
          details,
          page: `${window.location.pathname}${window.location.hash}`,
        }),
      });
      if (!response.ok) {
        setError("Could not send that. Try again.");
        return;
      }
      const data = (await response.json()) as { item: FeedbackItem };
      setSent(data.item);
      setTitle("");
      setDetails("");
    } catch {
      setError("Could not send that. Try again.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className={clsx(
          "flex items-center gap-1.5 rounded-[2px] border border-[#A97329] bg-[#F3E6C8] font-medium text-[#6B4A16] transition-colors hover:bg-[#EFDFB8]",
          compact ? "size-8 justify-center" : "h-8 px-2.5 text-[12px]",
        )}
        aria-label="Send feedback"
      >
        <MessageSquarePlus size={compact ? 15 : 13} />
        {compact ? null : "Feedback"}
      </button>

      {open ? (
        <div
          className="fixed inset-0 z-[90] flex items-end justify-center bg-ink/25 p-0 md:items-center md:p-6"
          onClick={() => {
            setOpen(false);
            setSent(null);
          }}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-label="Feedback"
            className="flex max-h-[92vh] w-full max-w-[560px] flex-col rounded-t-[8px] border border-rule bg-sheet md:max-h-[80vh] md:rounded-[6px]"
            onClick={(event) => event.stopPropagation()}
          >
            <div className="flex items-center gap-2 border-b border-rule px-4 py-3">
              <MessageSquarePlus size={15} />
              <span className="text-[14px] font-semibold">Feedback</span>
              <span className="font-mono text-[10px] text-muted">
                problems and ideas welcome
              </span>
              <button
                type="button"
                onClick={() => {
                  setOpen(false);
                  setSent(null);
                }}
                aria-label="Close feedback"
                className="ml-auto p-1 text-muted"
              >
                <X size={16} />
              </button>
            </div>

            <div className="flex gap-1 border-b border-rule px-3 py-2">
              {(
                [
                  ["send", "Send feedback"],
                  ["recent", "Recent"],
                ] as const
              ).map(([value, label]) => (
                <button
                  key={value}
                  type="button"
                  onClick={() => {
                    setTab(value);
                    if (value === "recent") void loadItems();
                  }}
                  className={clsx(
                    "h-8 rounded-[2px] px-3 text-[12px]",
                    tab === value ? "bg-ink text-sheet" : "text-muted hover:text-ink",
                  )}
                >
                  {label}
                </button>
              ))}
            </div>

            <div className="min-h-0 flex-1 overflow-y-auto px-4 py-4">
              {tab === "send" ? (
                sent ? (
                  <div>
                    <p className="flex items-center gap-1.5 text-[13px] font-medium text-[#4F6B4A]">
                      <Lightbulb size={14} /> Sent. The team can see it now.
                    </p>
                    {sent.aiReply ? (
                      <div className="mt-3 border-l-2 border-[#A97329] bg-[#F7EFDC] px-3 py-2">
                        <p className="font-mono text-[9px] uppercase tracking-[0.04em] text-[#6B4A16]">
                          assistant
                        </p>
                        <p className="mt-1 whitespace-pre-wrap text-[12.5px] leading-relaxed">
                          {sent.aiReply}
                        </p>
                      </div>
                    ) : null}
                    <div className="mt-4 flex gap-2">
                      <button
                        type="button"
                        onClick={() => setSent(null)}
                        className="h-9 border border-ink bg-ink px-3 text-[12px] text-sheet"
                      >
                        Send another
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setSent(null);
                          setTab("recent");
                        }}
                        className="h-9 border border-rule px-3 text-[12px] text-muted"
                      >
                        See all feedback
                      </button>
                    </div>
                  </div>
                ) : (
                  <>
                    <div className="flex gap-1.5">
                      {(
                        [
                          ["problem", "Something is broken"],
                          ["idea", "I have an idea"],
                        ] as const
                      ).map(([value, label]) => (
                        <button
                          key={value}
                          type="button"
                          onClick={() => setKind(value)}
                          className={clsx(
                            "flex h-9 flex-1 items-center justify-center gap-1.5 rounded-[2px] border text-[12px]",
                            kind === value
                              ? "border-ink bg-paper font-medium text-ink"
                              : "border-rule text-muted hover:text-ink",
                          )}
                        >
                          {value === "problem" ? (
                            <TriangleAlert size={13} />
                          ) : (
                            <Lightbulb size={13} />
                          )}
                          {label}
                        </button>
                      ))}
                    </div>

                    <label className="mt-4 block">
                      <span className="mb-1 block text-[11.5px] font-medium text-muted">
                        Title
                      </span>
                      <input
                        value={title}
                        onChange={(event) => setTitle(event.target.value)}
                        placeholder={
                          kind === "problem"
                            ? "What went wrong, in one line?"
                            : "What would you like the app to do?"
                        }
                        className={`${field} h-10`}
                        maxLength={160}
                      />
                    </label>

                    <label className="mt-3 block">
                      <span className="mb-1 block text-[11.5px] font-medium text-muted">
                        Details
                      </span>
                      <textarea
                        value={details}
                        onChange={(event) => setDetails(event.target.value)}
                        rows={4}
                        placeholder={
                          kind === "problem"
                            ? "What were you doing, and what happened instead?"
                            : "How would you use it? What would it replace?"
                        }
                        className={`${field} resize-y`}
                        maxLength={4000}
                      />
                    </label>

                    <p className="mt-2 font-mono text-[10px] text-muted">
                      Sent with your department and the page you are on. No personal data.
                    </p>

                    {error ? (
                      <p className="mt-2 text-[12px] text-accent">{error}</p>
                    ) : null}

                    <button
                      type="button"
                      onClick={() => void submit()}
                      disabled={busy}
                      className="mt-4 flex h-10 w-full items-center justify-center gap-2 bg-ink text-[13px] font-medium text-sheet disabled:opacity-50"
                    >
                      {busy ? <Loader2 size={14} className="animate-spin" /> : null}
                      {busy ? "Sending" : "Send feedback"}
                    </button>
                  </>
                )
              ) : (
                <div>
                  {loading ? (
                    <p className="flex items-center gap-2 text-[12.5px] text-muted">
                      <Loader2 size={13} className="animate-spin" /> Loading
                    </p>
                  ) : items.length === 0 ? (
                    <p className="text-[12.5px] text-muted">
                      No feedback yet. Yours would be the first.
                    </p>
                  ) : (
                    <div className="space-y-3">
                      {items.map((item) => (
                        <div key={item.id} className="border border-rule p-3">
                          <div className="flex items-center gap-2">
                            <span
                              className={clsx(
                                "rounded-[2px] px-1.5 py-0.5 font-mono text-[9px] uppercase tracking-[0.04em]",
                                item.kind === "idea"
                                  ? "bg-[#F3E6C8] text-[#6B4A16]"
                                  : "bg-[#F5E4DF] text-[#8E341E]",
                              )}
                            >
                              {item.kind}
                            </span>
                            <span className="min-w-0 flex-1 truncate text-[13px] font-medium">
                              {item.title}
                            </span>
                            <span className="font-mono text-[9.5px] text-muted">
                              {item.status}
                            </span>
                          </div>
                          <p className="mt-1.5 whitespace-pre-wrap text-[12px] leading-relaxed text-ink/80">
                            {item.details}
                          </p>
                          {item.aiReply ? (
                            <p className="mt-2 border-l-2 border-[#A97329] bg-[#F7EFDC] px-2.5 py-1.5 text-[11.5px] leading-relaxed">
                              {item.aiReply}
                            </p>
                          ) : null}
                          <p className="mt-1.5 font-mono text-[9.5px] text-muted">
                            {item.department ?? "company"} ·{" "}
                            {new Date(item.createdAt).toLocaleDateString("en-GB")}
                          </p>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>
        </div>
      ) : null}
    </>
  );
}
