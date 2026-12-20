"use client";

import { Plus, Trash2 } from "lucide-react";
import { usePlan } from "@/lib/store";
import { COLOR_ORDER, OBJECTIVE_COLORS, STATUS, STATUS_ORDER } from "@/lib/colors";
import { krProgress, objectiveProgress } from "@/lib/rows";
import { addDays, todayIso } from "@/lib/date";
import type { ColorKey, KeyResult, Objective, Status } from "@/lib/types";
import { AutoTextarea, Button, DangerButton, Progress } from "./ui";

function nextDate(docYear: number): string {
  const today = todayIso();
  return today.startsWith(String(docYear)) ? today : `${docYear}-01-05`;
}

export function OkrView() {
  const doc = usePlan((state) => state.doc);
  const update = usePlan((state) => state.update);

  const addObjective = () => {
    if (doc.objectives.length >= 3) return;
    const color = COLOR_ORDER[doc.objectives.length % COLOR_ORDER.length];
    update((draft) => {
      draft.objectives.push({
        id: crypto.randomUUID(),
        title: "",
        color,
        quarter: 0,
        keyResults: [],
      });
    });
  };

  return (
    <div className="h-full overflow-y-auto bg-paper">
      <div className="mx-auto max-w-[1240px] px-5 py-7 md:px-8 md:py-9">
        <div className="flex flex-wrap items-end justify-between gap-4 border-b border-ink/20 pb-4">
          <div>
            <h1 className="text-[24px] font-semibold leading-none tracking-[-0.03em]">Objectives</h1>
            <p className="mt-2 max-w-[62ch] text-[12.5px] leading-relaxed text-muted">
              Three objectives, three key results each. Lead with one per quarter and keep the
              other two sustaining. If a key result cannot be counted, it is an activity.
            </p>
          </div>
          <div className="flex items-center gap-3">
            <span className="font-mono text-[10.5px] text-muted">{doc.objectives.length}/3</span>
            <Button
              variant="primary"
              size="sm"
              onClick={addObjective}
              disabled={doc.objectives.length >= 3}
              title={doc.objectives.length >= 3 ? "Three is the ceiling" : "Add an objective"}
            >
              <Plus size={14} /> Add objective
            </Button>
          </div>
        </div>

        {doc.objectives.length === 0 ? (
          <div className="mt-14 grid gap-10 md:grid-cols-[1fr_320px]">
            <div>
              <p className="font-mono text-[10.5px] text-muted">January · weeks 1–2</p>
              <h2 className="mt-3 max-w-[24ch] text-[28px] font-semibold leading-[1.12] tracking-[-0.035em]">
                The year is waiting for three sentences that matter.
              </h2>
              <p className="mt-4 max-w-[52ch] text-[13px] leading-relaxed text-muted">
                Your job description and OKRs are being settled in the first two weeks of January.
                When they land, write one objective per column, give each three measurable key
                results, and schedule the actions that move them.
              </p>
              <Button variant="primary" className="mt-6" onClick={addObjective}>
                <Plus size={14} /> Add the first objective
              </Button>
            </div>
            <div className="border-l border-rule pl-5">
              <p className="text-[10.5px] font-medium tracking-[0.02em] text-muted">
                How the three connect
              </p>
              <ol className="mt-3 space-y-3 text-[12px] leading-relaxed text-muted">
                <li>
                  <span className="font-medium text-ink">Objective</span> — the outcome you want by
                  a quarter.
                </li>
                <li>
                  <span className="font-medium text-ink">Key result</span> — a number and a date
                  that prove it happened.
                </li>
                <li>
                  <span className="font-medium text-ink">Action</span> — the dated work on the
                  timeline that moves the number.
                </li>
              </ol>
            </div>
          </div>
        ) : (
          <div className="mt-7 grid grid-cols-1 gap-y-10 min-[1120px]:grid-cols-3 min-[1120px]:gap-x-8">
            {doc.objectives.map((objective) => (
              <ObjectiveColumn key={objective.id} objective={objective} docYear={doc.year} />
            ))}
            {Array.from({ length: Math.max(0, 3 - doc.objectives.length) }).map((_, index) => (
              <section
                key={`slot-${index}`}
                className="border-t border-dashed border-rule pt-4 min-[1120px]:border-l min-[1120px]:border-l-rule min-[1120px]:pl-8"
              >
                <span className="font-mono text-[9.5px] text-muted">open slot</span>
                <button
                  type="button"
                  onClick={addObjective}
                  className="mt-3 flex w-full items-center justify-center gap-1.5 border border-dashed border-rule py-2 text-[11.5px] text-muted transition-colors hover:border-ink/30 hover:text-ink"
                >
                  <Plus size={12} /> Add objective
                </button>
              </section>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

function ObjectiveColumn({ objective, docYear }: { objective: Objective; docYear: number }) {
  const update = usePlan((state) => state.update);
  const palette = OBJECTIVE_COLORS[objective.color];
  const progress = objectiveProgress(objective);

  return (
    <section
      className="min-[1120px]:border-l min-[1120px]:border-rule min-[1120px]:pl-8 min-[1120px]:first:border-l-0 min-[1120px]:first:pl-0"
      style={{ borderTop: `3px solid ${palette.base}` }}
    >
      <div className="flex items-center gap-2 pt-3">
        <div className="flex items-center gap-1" aria-label="Objective colour">
          {COLOR_ORDER.map((color: ColorKey) => (
            <button
              key={color}
              type="button"
              aria-label={OBJECTIVE_COLORS[color].label}
              aria-pressed={objective.color === color}
              onClick={() =>
                update((draft) => {
                  const item = draft.objectives.find((o) => o.id === objective.id);
                  if (item) item.color = color;
                })
              }
              className="size-[11px] rounded-[1px] border transition-transform hover:scale-110"
              style={{
                backgroundColor: OBJECTIVE_COLORS[color].base,
                borderColor:
                  objective.color === color ? "#15181A" : "rgba(21,24,26,0.12)",
              }}
            />
          ))}
        </div>
        <span className="ml-auto" />
        <select
          aria-label="Lead quarter"
          value={objective.quarter}
          onChange={(event) =>
            update((draft) => {
              const item = draft.objectives.find((o) => o.id === objective.id);
              if (item) item.quarter = Number(event.target.value) as Objective["quarter"];
            })
          }
          className="h-6 rounded-[1px] border-0 bg-transparent px-1 font-mono text-[10px] text-muted hover:bg-ink/5 focus:outline-none"
        >
          <option value={0}>No lead quarter</option>
          <option value={1}>Lead Q1</option>
          <option value={2}>Lead Q2</option>
          <option value={3}>Lead Q3</option>
          <option value={4}>Lead Q4</option>
        </select>
        <DangerButton
          className="h-6 px-1"
          label="Delete objective"
          onConfirm={() =>
            update((draft) => {
              draft.objectives = draft.objectives.filter((o) => o.id !== objective.id);
            })
          }
        >
          <Trash2 size={12} />
        </DangerButton>
      </div>

      <AutoTextarea
        value={objective.title}
        minRows={1}
        placeholder="Name the outcome"
        aria-label="Objective title"
        onChange={(event) =>
          update((draft) => {
            const item = draft.objectives.find((o) => o.id === objective.id);
            if (item) item.title = event.target.value;
          })
        }
        className="mt-2 w-full border-0 bg-transparent p-0 text-[17px] font-semibold leading-[1.2] tracking-[-0.02em] placeholder:text-muted/40 focus:outline-none"
      />

      <div className="mt-3 flex items-center gap-2">
        <Progress value={progress} color={palette.base} />
        <span className="shrink-0 font-mono text-[9.5px] text-muted">{Math.round(progress)}%</span>
      </div>

      <div className="mt-5 space-y-5">
        {objective.keyResults.map((kr) => (
          <KeyResultBlock key={kr.id} objective={objective} kr={kr} docYear={docYear} />
        ))}
      </div>

      <button
        type="button"
        onClick={() =>
          update((draft) => {
            const item = draft.objectives.find((o) => o.id === objective.id);
            if (!item) return;
            const due =
              item.quarter > 0
                ? `${docYear}-${String(item.quarter * 3).padStart(2, "0")}-${item.quarter === 1 ? "31" : "30"}`
                : `${docYear}-12-31`;
            item.keyResults.push({
              id: crypto.randomUUID(),
              title: "",
              due,
              actions: [],
            });
          })
        }
        className="mt-4 flex w-full items-center justify-center gap-1.5 border border-dashed border-rule py-2 text-[11.5px] text-muted transition-colors hover:border-ink/30 hover:text-ink"
      >
        <Plus size={12} /> Add key result
      </button>
    </section>
  );
}

function KeyResultBlock({
  objective,
  kr,
  docYear,
}: {
  objective: Objective;
  kr: KeyResult;
  docYear: number;
}) {
  const update = usePlan((state) => state.update);
  const palette = OBJECTIVE_COLORS[objective.color];
  const value = krProgress(kr);

  const patchKr = (mutate: (item: KeyResult) => void) =>
    update((draft) => {
      for (const obj of draft.objectives) {
        const item = obj.keyResults.find((k) => k.id === kr.id);
        if (item) mutate(item);
      }
    });

  return (
    <div className="border-t border-rule pt-3">
      <div className="flex items-start gap-1.5">
        <AutoTextarea
          value={kr.title}
          minRows={1}
          placeholder="Key result — number and date"
          aria-label="Key result title"
          onChange={(event) => patchKr((item) => (item.title = event.target.value))}
          className="w-full border-0 bg-transparent p-0 text-[12.5px] font-medium leading-snug placeholder:text-muted/40 focus:outline-none"
        />
        <DangerButton
          className="h-6 px-1"
          label="Delete key result"
          onConfirm={() =>
            update((draft) => {
              for (const obj of draft.objectives) {
                obj.keyResults = obj.keyResults.filter((k) => k.id !== kr.id);
              }
            })
          }
        >
          <Trash2 size={11} />
        </DangerButton>
      </div>

      <div className="mt-2 flex items-end gap-2">
        <div className="min-w-0 flex-1">
          <span className="mb-0.5 block font-mono text-[8.5px] text-muted">
            {kr.actions.length === 0
              ? "no actions yet"
              : `${kr.actions.filter((action) => action.status === "done").length} of ${kr.actions.length} actions done`}
          </span>
          <div className="flex h-7 items-center gap-2">
            <Progress value={value} color={palette.base} />
            <span className="shrink-0 font-mono text-[9px] text-muted">{Math.round(value)}%</span>
            {value === 100 && kr.actions.length > 0 ? (
              <span className="shrink-0 text-[9px] font-medium text-[#5B7355]">complete</span>
            ) : null}
          </div>
        </div>
        <label className="block w-[116px] shrink-0">
          <span className="mb-0.5 block font-mono text-[8.5px] text-muted">due</span>
          <input
            type="date"
            value={kr.due}
            onChange={(event) => patchKr((item) => (item.due = event.target.value))}
            className="h-7 w-full rounded-[2px] border border-rule bg-sheet px-1 font-mono text-[10px] text-ink focus:border-ink/40 focus:outline-none"
          />
        </label>
      </div>

      <div className="mt-2">
        {kr.actions.map((action) => (
          <div
            key={action.id}
            className="group flex items-start gap-1.5 border-b border-rule/40 py-1.5"
          >
            <button
              type="button"
              aria-label={action.status === "done" ? "Mark not done" : "Mark done"}
              onClick={() =>
                patchKr((item) => {
                  const target = item.actions.find((a) => a.id === action.id);
                  if (target) target.status = target.status === "done" ? "planned" : "done";
                })
              }
              className="mt-[2px] flex size-[11px] shrink-0 items-center justify-center rounded-[1px] border"
              style={{
                borderColor:
                  action.status === "done" ? "#15181A" : "rgba(21,24,26,0.2)",
                backgroundColor: action.status === "done" ? "#15181A" : "#FCFCF9",
              }}
            >
              {action.status === "done" ? (
                <span className="text-[8px] leading-none text-sheet">✓</span>
              ) : null}
            </button>

            <div className="min-w-0 flex-1">
              <AutoTextarea
                value={action.title}
                minRows={1}
                aria-label="Action title"
                onChange={(event) =>
                  patchKr((item) => {
                    const target = item.actions.find((a) => a.id === action.id);
                    if (target) target.title = event.target.value;
                  })
                }
                className="w-full border-0 bg-transparent p-0 text-[11.5px] leading-snug focus:outline-none"
              />
              <div className="mt-0.5 flex items-center gap-1">
                <input
                  type="date"
                  value={action.start}
                  aria-label="Action start"
                  onChange={(event) =>
                    patchKr((item) => {
                      const target = item.actions.find((a) => a.id === action.id);
                      if (target) {
                        target.start = event.target.value;
                        if (target.end < target.start) target.end = target.start;
                      }
                    })
                  }
                  className="h-5 w-[92px] border-0 bg-transparent p-0 font-mono text-[9px] text-muted focus:outline-none"
                />
                <span className="font-mono text-[9px] text-muted/50">→</span>
                <input
                  type="date"
                  value={action.end}
                  aria-label="Action end"
                  onChange={(event) =>
                    patchKr((item) => {
                      const target = item.actions.find((a) => a.id === action.id);
                      if (target) {
                        target.end = event.target.value;
                        if (target.end < target.start) target.start = target.end;
                      }
                    })
                  }
                  className="h-5 w-[92px] border-0 bg-transparent p-0 font-mono text-[9px] text-muted focus:outline-none"
                />
              </div>
            </div>

            <select
              value={action.status}
              aria-label="Action status"
              onChange={(event) =>
                patchKr((item) => {
                  const target = item.actions.find((a) => a.id === action.id);
                  if (target) target.status = event.target.value as Status;
                })
              }
              className="mt-[1px] h-5 shrink-0 rounded-[1px] border-0 bg-transparent px-0 font-mono text-[8.5px] focus:outline-none"
              style={{ color: STATUS[action.status].color }}
            >
              {STATUS_ORDER.map((status) => (
                <option key={status} value={status}>
                  {STATUS[status].label}
                </option>
              ))}
            </select>

            <button
              type="button"
              aria-label="Remove action"
              onClick={() =>
                patchKr((item) => {
                  item.actions = item.actions.filter((a) => a.id !== action.id);
                })
              }
              className="mt-[2px] text-muted/50 opacity-0 transition-opacity hover:text-accent group-hover:opacity-100"
            >
              <Trash2 size={10} />
            </button>
          </div>
        ))}

        <button
          type="button"
          onClick={() => {
            const start = nextDate(docYear);
            const id = crypto.randomUUID();
            patchKr((item) => {
              item.actions.push({
                id,
                title: "",
                start,
                end: addDays(start, 4),
                status: "planned",
              });
            });
            const collapsedNow = usePlan.getState().collapsed;
            const key = `kr:${kr.id}`;
            if (collapsedNow.includes(key)) usePlan.getState().toggleCollapse(key);
          }}
          className="mt-2 inline-flex items-center gap-1 text-[10.5px] text-muted hover:text-ink"
        >
          <Plus size={11} /> Add action
        </button>
      </div>
    </div>
  );
}
