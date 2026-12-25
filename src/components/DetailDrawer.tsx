"use client";

import { useEffect, useState } from "react";
import { CalendarDays, Check, ExternalLink, Plus, X } from "lucide-react";
import clsx from "clsx";
import { usePlan } from "@/lib/store";
import { OBJECTIVE_COLORS, STATUS, STATUS_ORDER } from "@/lib/colors";
import type { Action, FixedKind, KeyResult, Objective, PlanDoc } from "@/lib/types";
import { Button, DangerButton, Field, inputClass } from "./ui";

function locateAction(
  doc: PlanDoc,
  id: string,
): { action: Action; objective?: Objective; kr?: KeyResult } | null {
  for (const objective of doc.objectives) {
    for (const kr of objective.keyResults) {
      const action = kr.actions.find((item) => item.id === id);
      if (action) return { action, objective, kr };
    }
  }
  const action = doc.bau.find((item) => item.id === id);
  return action ? { action } : null;
}

const FIXED_KINDS: { value: FixedKind; label: string }[] = [
  { value: "event", label: "Event" },
  { value: "factory", label: "Factory" },
  { value: "holiday", label: "Holiday" },
  { value: "review", label: "Review" },
];

function removeActionFromDraft(draft: PlanDoc, id: string) {
  for (const objective of draft.objectives) {
    for (const kr of objective.keyResults) {
      kr.actions = kr.actions.filter((action) => action.id !== id);
    }
  }
  draft.bau = draft.bau.filter((action) => action.id !== id);
}

export function DetailDrawer() {
  const selection = usePlan((state) => state.selection);
  const select = usePlan((state) => state.select);
  const doc = usePlan((state) => state.doc);
  const update = usePlan((state) => state.update);
  const setView = usePlan((state) => state.setView);
  const [checklistText, setChecklistText] = useState("");

  useEffect(() => {
    if (!selection) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") select(null);
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [selection, select]);

  if (!selection) return null;

  const located = selection.type === "action" ? locateAction(doc, selection.id) : null;
  const action = located?.action;
  const objective = located?.objective;
  const krTitle = located?.kr?.title;

  const milestone =
    selection.type === "milestone"
      ? doc.milestones.find((item) => item.id === selection.id)
      : undefined;
  const fixed =
    selection.type === "fixed" ? doc.fixed.find((item) => item.id === selection.id) : undefined;

  if (!action && !milestone && !fixed) return null;

  const palette = objective
    ? OBJECTIVE_COLORS[objective.color]
    : { base: "#53666E", soft: "#E2E8EA", deep: "#314147" };

  const kindLabel = action
    ? objective
      ? "Key Initiative · objective"
      : "Key Initiative · business as usual"
    : milestone
      ? "Milestone"
      : "Fixed date";

  return (
    <>
      <div
        className="fixed inset-0 z-40 bg-ink/20 lg:hidden"
        onClick={() => select(null)}
        aria-hidden
      />
      <aside
        className="fixed bottom-0 right-0 top-0 z-50 flex w-full flex-col border-l border-rule bg-sheet shadow-[-12px_0_40px_rgba(21,24,26,0.08)] lg:top-14 lg:z-40 lg:w-[400px]"
        aria-label="Details"
      >
        <div className="flex items-start justify-between border-b border-rule px-4 py-3.5">
          <div className="min-w-0">
            <div className="flex items-center gap-1.5">
              {objective ? (
                <span
                  className="inline-block size-[7px] rounded-full"
                  style={{ backgroundColor: palette.base }}
                />
              ) : null}
              <span className="font-mono text-[9.5px] tracking-[0.02em] text-muted">
                {kindLabel}
              </span>
            </div>
            <h2 className="mt-1 truncate text-[15px] font-semibold tracking-[-0.01em]">
              {action?.title || milestone?.title || fixed?.title || "Untitled"}
            </h2>
            {krTitle ? (
              <p className="mt-0.5 truncate text-[11px] text-muted">{krTitle}</p>
            ) : null}
          </div>
          <button
            type="button"
            aria-label="Close details"
            onClick={() => select(null)}
            className="ml-2 inline-flex size-7 items-center justify-center rounded-[2px] text-muted hover:bg-paper hover:text-ink"
          >
            <X size={15} />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto px-4 py-4">
          {action ? (
            <div className="space-y-4">
              <Field label="Title">
                <textarea
                  value={action.title}
                  rows={2}
                  onChange={(event) =>
                    update((draft) => {
                      const target = draft.bau.find((item) => item.id === action.id);
                      if (target) target.title = event.target.value;
                      for (const obj of draft.objectives) {
                        for (const kr of obj.keyResults) {
                          const item = kr.actions.find((a) => a.id === action.id);
                          if (item) item.title = event.target.value;
                        }
                      }
                    })
                  }
                  className={`${inputClass} resize-none`}
                />
              </Field>

              <div>
                <span className="mb-1.5 block text-[11px] font-medium tracking-[0.02em] text-muted">
                  Status
                </span>
                <div className="grid grid-cols-2 gap-1.5">
                  {STATUS_ORDER.map((status) => {
                    const config = STATUS[status];
                    const active = action.status === status;
                    return (
                      <button
                        key={status}
                        type="button"
                        onClick={() =>
                          update((draft) => {
                            for (const obj of draft.objectives) {
                              for (const kr of obj.keyResults) {
                                const item = kr.actions.find((a) => a.id === action.id);
                                if (item) item.status = status;
                              }
                            }
                            const item = draft.bau.find((a) => a.id === action.id);
                            if (item) item.status = status;
                          })
                        }
                        className={clsx(
                          "flex h-8 items-center gap-1.5 rounded-[2px] border px-2 text-[11.5px] transition-colors",
                          active
                            ? "border-ink/30 bg-paper font-medium text-ink"
                            : "border-rule bg-sheet text-muted hover:text-ink",
                        )}
                      >
                        <span
                          className="inline-block size-[7px] rounded-full"
                          style={{ backgroundColor: config.color }}
                        />
                        {config.label}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2">
                <Field label="Start">
                  <input
                    type="date"
                    value={action.start}
                    onChange={(event) =>
                      update((draft) => {
                        const apply = (item: Action) => {
                          item.start = event.target.value;
                          if (item.end < item.start) item.end = item.start;
                        };
                        for (const obj of draft.objectives) {
                          for (const kr of obj.keyResults) {
                            const item = kr.actions.find((a) => a.id === action.id);
                            if (item) apply(item);
                          }
                        }
                        const item = draft.bau.find((a) => a.id === action.id);
                        if (item) apply(item);
                      })
                    }
                    className={inputClass}
                  />
                </Field>
                <Field label="End">
                  <input
                    type="date"
                    value={action.end}
                    onChange={(event) =>
                      update((draft) => {
                        const apply = (item: Action) => {
                          item.end = event.target.value;
                          if (item.end < item.start) item.start = item.end;
                        };
                        for (const obj of draft.objectives) {
                          for (const kr of obj.keyResults) {
                            const item = kr.actions.find((a) => a.id === action.id);
                            if (item) apply(item);
                          }
                        }
                        const item = draft.bau.find((a) => a.id === action.id);
                        if (item) apply(item);
                      })
                    }
                    className={inputClass}
                  />
                </Field>
              </div>

              <Field label="Notes" hint="Context, decisions, links — anything the future you needs.">
                <textarea
                  value={action.notes ?? ""}
                  rows={4}
                  placeholder="What is this, and what does done look like?"
                  onChange={(event) =>
                    update((draft) => {
                      for (const obj of draft.objectives) {
                        for (const kr of obj.keyResults) {
                          const item = kr.actions.find((a) => a.id === action.id);
                          if (item) item.notes = event.target.value;
                        }
                      }
                      const item = draft.bau.find((a) => a.id === action.id);
                      if (item) item.notes = event.target.value;
                    })
                  }
                  className={`${inputClass} resize-y`}
                />
              </Field>

              <div>
                <span className="mb-1.5 block text-[11px] font-medium tracking-[0.02em] text-muted">
                  Checklist
                </span>
                <div className="space-y-1">
                  {(action.checklist ?? []).map((item) => (
                    <div key={item.id} className="group flex items-start gap-2 py-0.5">
                      <button
                        type="button"
                        aria-label={item.done ? "Mark not done" : "Mark done"}
                        onClick={() =>
                          update((draft) => {
                            const apply = (target: Action) => {
                              const found = target.checklist?.find((c) => c.id === item.id);
                              if (found) found.done = !found.done;
                            };
                            for (const obj of draft.objectives) {
                              for (const kr of obj.keyResults) {
                                const target = kr.actions.find((a) => a.id === action.id);
                                if (target) apply(target);
                              }
                            }
                            const target = draft.bau.find((a) => a.id === action.id);
                            if (target) apply(target);
                          })
                        }
                        className={clsx(
                          "mt-[2px] flex size-[12px] shrink-0 items-center justify-center rounded-[1px] border",
                          item.done
                            ? "border-ink bg-ink text-sheet"
                            : "border-rule bg-sheet hover:border-ink/50",
                        )}
                      >
                        {item.done ? <Check size={9} strokeWidth={3} /> : null}
                      </button>
                      <span
                        className={clsx(
                          "flex-1 text-[12px] leading-snug",
                          item.done && "done-strike text-muted",
                        )}
                      >
                        {item.text}
                      </span>
                      <button
                        type="button"
                        aria-label="Remove checklist item"
                        onClick={() =>
                          update((draft) => {
                            const apply = (target: Action) => {
                              target.checklist = target.checklist?.filter((c) => c.id !== item.id);
                            };
                            for (const obj of draft.objectives) {
                              for (const kr of obj.keyResults) {
                                const target = kr.actions.find((a) => a.id === action.id);
                                if (target) apply(target);
                              }
                            }
                            const target = draft.bau.find((a) => a.id === action.id);
                            if (target) apply(target);
                          })
                        }
                        className="-m-1 flex size-7 items-center justify-center rounded-[2px] opacity-60 transition-opacity hover:text-accent lg:opacity-0 lg:group-hover:opacity-100"
                      >
                        <X size={12} />
                      </button>
                    </div>
                  ))}
                </div>

                <form
                  className="mt-2 flex gap-1.5"
                  onSubmit={(event) => {
                    event.preventDefault();
                    if (!checklistText.trim()) return;
                    const text = checklistText.trim();
                    setChecklistText("");
                    update((draft) => {
                      const apply = (target: Action) => {
                        target.checklist = [
                          ...(target.checklist ?? []),
                          { id: crypto.randomUUID(), text, done: false },
                        ];
                      };
                      for (const obj of draft.objectives) {
                        for (const kr of obj.keyResults) {
                          const target = kr.actions.find((a) => a.id === action.id);
                          if (target) apply(target);
                        }
                      }
                      const target = draft.bau.find((a) => a.id === action.id);
                      if (target) apply(target);
                    });
                  }}
                >
                  <input
                    value={checklistText}
                    onChange={(event) => setChecklistText(event.target.value)}
                    placeholder="Add a step"
                    className={`${inputClass} h-8`}
                  />
                  <Button type="submit" size="sm" aria-label="Add checklist item">
                    <Plus size={13} />
                  </Button>
                </form>
              </div>

              {objective ? (
                <button
                  type="button"
                  onClick={() => setView("okrs")}
                  className="inline-flex items-center gap-1.5 text-[11.5px] text-muted underline decoration-rule underline-offset-4 hover:text-ink hover:decoration-ink"
                >
                  <ExternalLink size={11} /> Open in OKRs
                </button>
              ) : null}

              <div className="border-t border-rule pt-3">
                <DangerButton
                  onConfirm={() => {
                    update((draft) => removeActionFromDraft(draft, action.id));
                    select(null);
                  }}
                >
                  Delete key initiative
                </DangerButton>
              </div>
            </div>
          ) : null}

          {milestone ? (
            <div className="space-y-4">
              <Field label="Title">
                <textarea
                  value={milestone.title}
                  rows={2}
                  onChange={(event) =>
                    update((draft) => {
                      const item = draft.milestones.find((m) => m.id === milestone.id);
                      if (item) item.title = event.target.value;
                    })
                  }
                  className={`${inputClass} resize-none`}
                />
              </Field>

              <Field label="Date">
                <input
                  type="date"
                  value={milestone.date}
                  onChange={(event) =>
                    update((draft) => {
                      const item = draft.milestones.find((m) => m.id === milestone.id);
                      if (item) item.date = event.target.value;
                    })
                  }
                  className={inputClass}
                />
              </Field>

              <label className="flex items-center gap-2 text-[12px]">
                <input
                  type="checkbox"
                  checked={milestone.done}
                  onChange={(event) =>
                    update((draft) => {
                      const item = draft.milestones.find((m) => m.id === milestone.id);
                      if (item) item.done = event.target.checked;
                    })
                  }
                  className="size-3.5 accent-[#15181a]"
                />
                Mark as reached
              </label>

              <Field label="Objective">
                <select
                  value={milestone.objectiveId ?? ""}
                  onChange={(event) =>
                    update((draft) => {
                      const item = draft.milestones.find((m) => m.id === milestone.id);
                      if (item) item.objectiveId = event.target.value || undefined;
                    })
                  }
                  className={inputClass}
                >
                  <option value="">No objective</option>
                  {doc.objectives.map((item) => (
                    <option key={item.id} value={item.id}>
                      {item.title || "Untitled objective"}
                    </option>
                  ))}
                </select>
              </Field>

              <Field label="Notes">
                <textarea
                  value={milestone.notes ?? ""}
                  rows={4}
                  onChange={(event) =>
                    update((draft) => {
                      const item = draft.milestones.find((m) => m.id === milestone.id);
                      if (item) item.notes = event.target.value;
                    })
                  }
                  className={`${inputClass} resize-y`}
                />
              </Field>

              <div className="border-t border-rule pt-3">
                <DangerButton
                  onConfirm={() => {
                    update((draft) => {
                      draft.milestones = draft.milestones.filter((m) => m.id !== milestone.id);
                    });
                    select(null);
                  }}
                >
                  Delete milestone
                </DangerButton>
              </div>
            </div>
          ) : null}

          {fixed ? (
            <div className="space-y-4">
              <Field label="Title">
                <textarea
                  value={fixed.title}
                  rows={2}
                  onChange={(event) =>
                    update((draft) => {
                      const item = draft.fixed.find((f) => f.id === fixed.id);
                      if (item) item.title = event.target.value;
                    })
                  }
                  className={`${inputClass} resize-none`}
                />
              </Field>

              <div className="grid grid-cols-2 gap-2">
                <Field label="Start">
                  <input
                    type="date"
                    value={fixed.start}
                    onChange={(event) =>
                      update((draft) => {
                        const item = draft.fixed.find((f) => f.id === fixed.id);
                        if (item) {
                          item.start = event.target.value;
                          if (item.end < item.start) item.end = item.start;
                        }
                      })
                    }
                    className={inputClass}
                  />
                </Field>
                <Field label="End">
                  <input
                    type="date"
                    value={fixed.end}
                    onChange={(event) =>
                      update((draft) => {
                        const item = draft.fixed.find((f) => f.id === fixed.id);
                        if (item) {
                          item.end = event.target.value;
                          if (item.end < item.start) item.start = item.end;
                        }
                      })
                    }
                    className={inputClass}
                  />
                </Field>
              </div>

              <Field label="Kind">
                <select
                  value={fixed.kind}
                  onChange={(event) =>
                    update((draft) => {
                      const item = draft.fixed.find((f) => f.id === fixed.id);
                      if (item) item.kind = event.target.value as FixedKind;
                    })
                  }
                  className={inputClass}
                >
                  {FIXED_KINDS.map((kind) => (
                    <option key={kind.value} value={kind.value}>
                      {kind.label}
                    </option>
                  ))}
                </select>
              </Field>

              <div className="border-t border-rule pt-3">
                <DangerButton
                  onConfirm={() => {
                    update((draft) => {
                      draft.fixed = draft.fixed.filter((f) => f.id !== fixed.id);
                    });
                    select(null);
                  }}
                >
                  Delete fixed date
                </DangerButton>
              </div>
            </div>
          ) : null}
        </div>

        <div
          className="flex items-center gap-1.5 border-t border-rule px-4 pt-2.5 font-mono text-[9.5px] text-muted"
          style={{ paddingBottom: "max(0.625rem, env(safe-area-inset-bottom))" }}
        >
          <CalendarDays size={11} />
          {action ? `${action.start} → ${action.end}` : null}
          {milestone ? milestone.date : null}
          {fixed ? `${fixed.start} → ${fixed.end}` : null}
          <span className="ml-auto">saved automatically</span>
        </div>
      </aside>
    </>
  );
}
