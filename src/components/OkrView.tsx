"use client";

import { useMemo, useState } from "react";
import { Pencil, Plus, Trash2 } from "lucide-react";
import { usePlan } from "@/lib/store";
import {
  COMPANY_COLORS,
  COMPANY_COLOR_ORDER,
  COLOR_ORDER,
  STATUS,
  STATUS_ORDER,
} from "@/lib/colors";
import { getCompanyGroups } from "@/lib/companies";
import {
  canEditDepartment,
  departmentOf,
  filterDocByDepartment,
} from "@/lib/departments";
import { krProgress, objectiveProgress } from "@/lib/rows";
import { addDays, todayIso } from "@/lib/date";
import type {
  CompanyColor,
  CompanyObjective,
  Department,
  KeyResult,
  Objective,
  Status,
} from "@/lib/types";
import {
  AutoTextarea,
  Button,
  DangerButton,
  Dialog,
  Field,
  inputClass,
  Progress,
} from "./ui";

function nextDate(docYear: number): string {
  const today = todayIso();
  return today.startsWith(String(docYear)) ? today : `${docYear}-01-05`;
}

export function OkrView() {
  const storedDoc = usePlan((state) => state.doc);
  const activeDepartment = usePlan((state) => state.activeDepartment);
  const role = usePlan((state) => state.role);
  const update = usePlan((state) => state.update);
  const [companyEditor, setCompanyEditor] = useState<CompanyObjective | "new" | null>(null);
  const doc = useMemo(
    () => filterDocByDepartment(storedDoc, activeDepartment),
    [storedDoc, activeDepartment],
  );
  const groups = getCompanyGroups(doc, { hideEmpty: Boolean(activeDepartment) });
  const isAdmin = role?.kind === "admin";
  const canAdd = isAdmin || canEditDepartment(role, activeDepartment ?? undefined);

  const addTeamObjective = (companyId: string) => {
    const color = COLOR_ORDER[doc.objectives.length % COLOR_ORDER.length];
    update((draft) => {
      draft.objectives.push({
        id: crypto.randomUUID(),
        title: "",
        color,
        quarter: 0,
        companyId,
        departmentId: activeDepartment ?? undefined,
        keyResults: [],
      });
    });
  };

  return (
    <div className="h-full overflow-y-auto bg-paper">
      <div className="mx-auto max-w-[1240px] px-5 py-7 md:px-8 md:py-9">
        <div className="flex flex-wrap items-end justify-between gap-4 border-b border-ink/20 pb-4">
          <div>
            <h1 className="text-[24px] font-semibold leading-none tracking-[-0.03em]">OKRs</h1>
            <p className="mt-2 max-w-[68ch] text-[12.5px] leading-relaxed text-muted">
              Company objectives hold department objectives. Department objectives hold key
              results. Key results hold the key initiatives that move them.
            </p>
          </div>
          <div className="flex items-center gap-3">
            <span className="font-mono text-[10.5px] text-muted">
              {doc.objectives.length} department objectives
            </span>
            {isAdmin ? (
              <Button variant="primary" size="sm" onClick={() => setCompanyEditor("new")}>
                <Plus size={14} /> Add company objective
              </Button>
            ) : null}
          </div>
        </div>

        {groups.map(({ company, objectives }) => {
          const palette = COMPANY_COLORS[company.color];
          const editable = company.id !== "unassigned" && isAdmin;
          return (
            <section
              key={company.id}
              className="mt-8 border-l-[6px] pl-4"
              style={{ borderColor: palette.base }}
            >
              <div
                className="flex flex-wrap items-center gap-x-3 gap-y-1.5 px-3 py-2"
                style={{ backgroundColor: palette.soft }}
              >
                <span
                  className="font-mono text-[9px] font-medium tracking-[0.02em]"
                  style={{ color: palette.deep }}
                >
                  company objective
                </span>
                <h2
                  className="text-[19px] font-semibold tracking-[-0.02em]"
                  style={{ color: palette.deep }}
                >
                  {company.title}
                </h2>
                <span className="font-mono text-[9.5px] text-muted">
                  {objectives.length} department{" "}
                  {objectives.length === 1 ? "objective" : "objectives"}
                </span>
                {editable ? (
                  <button
                    type="button"
                    onClick={() => setCompanyEditor(company)}
                    aria-label="Edit company objective"
                    className="ml-auto p-1 text-muted transition-colors hover:text-ink"
                  >
                    <Pencil size={13} />
                  </button>
                ) : null}
              </div>

              <div className="mt-5 grid grid-cols-1 gap-y-10 min-[1120px]:grid-cols-2 min-[1500px]:grid-cols-4 min-[1120px]:gap-x-8">
                {objectives.map((objective) => (
                  <fieldset
                    key={objective.id}
                    disabled={!canEditDepartment(role, objective.departmentId)}
                    className="min-w-0"
                  >
                    <ObjectiveColumn
                      objective={objective}
                      docYear={doc.year}
                      palette={palette}
                      departmentName={departmentOf(doc, objective)?.name}
                      departments={doc.departments ?? []}
                      canAssign={isAdmin}
                    />
                  </fieldset>
                ))}
                {canAdd ? (
                  <button
                    type="button"
                    onClick={() => addTeamObjective(company.id)}
                    className="flex min-h-[150px] flex-col items-center justify-center gap-2 border border-dashed border-rule text-[12px] text-muted transition-colors hover:border-ink/30 hover:text-ink"
                  >
                    <Plus size={16} />
                    Add department objective
                  </button>
                ) : null}
              </div>
            </section>
          );
        })}

        {companyEditor ? (
          <CompanyDialog
            key={companyEditor === "new" ? "new-company" : companyEditor.id}
            initial={companyEditor}
            onClose={() => setCompanyEditor(null)}
          />
        ) : null}
      </div>
    </div>
  );
}

function CompanyDialog({
  initial,
  onClose,
}: {
  initial: CompanyObjective | "new";
  onClose: () => void;
}) {
  const doc = usePlan((state) => state.doc);
  const update = usePlan((state) => state.update);
  const isNew = initial === "new";
  const company = isNew ? null : initial;
  const [title, setTitle] = useState(company?.title ?? "");
  const [color, setColor] = useState<CompanyColor>(company?.color ?? COMPANY_COLOR_ORDER[0]);
  const teamCount = company
    ? doc.objectives.filter((objective) => objective.companyId === company.id).length
    : 0;

  const save = (event: React.FormEvent) => {
    event.preventDefault();
    const clean = title.trim();
    if (!clean) return;
    update((draft) => {
      draft.companyObjectives ??= [];
      if (company) {
        const item = draft.companyObjectives.find((entry) => entry.id === company.id);
        if (item) {
          item.title = clean;
          item.color = color;
        }
      } else {
        draft.companyObjectives.push({ id: crypto.randomUUID(), title: clean, color });
      }
    });
    onClose();
  };

  return (
    <Dialog
      open
      onClose={onClose}
      title={isNew ? "Add company objective" : "Edit company objective"}
      description="The company-level outcome. Team objectives sit underneath it."
    >
      <form onSubmit={save} className="space-y-4">
        <Field label="Title">
          <input
            autoFocus
            value={title}
            onChange={(event) => setTitle(event.target.value)}
            placeholder="Increase Customer Switching Costs"
            className={inputClass}
          />
        </Field>

        <div>
          <span className="mb-1.5 block text-[11px] font-medium tracking-[0.02em] text-muted">
            Colour band
          </span>
          <div className="flex items-center gap-2">
            {COMPANY_COLOR_ORDER.map((key) => (
              <button
                key={key}
                type="button"
                aria-label={COMPANY_COLORS[key].label}
                aria-pressed={color === key}
                onClick={() => setColor(key)}
                className="size-8 rounded-[3px] border-2"
                style={{
                  backgroundColor: COMPANY_COLORS[key].base,
                  borderColor: color === key ? "#15181A" : "transparent",
                }}
              />
            ))}
          </div>
        </div>

        <div className="flex justify-end gap-2 border-t border-rule pt-3.5">
          <Button type="button" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" variant="primary" disabled={!title.trim()}>
            {isNew ? "Add company objective" : "Save"}
          </Button>
        </div>
      </form>

      {company ? (
        <div className="mt-4 border-t border-rule pt-3">
          <p className="text-[11.5px] leading-relaxed text-muted">
            Deleting this company objective leaves its {teamCount} department{" "}
            {teamCount === 1 ? "objective" : "objectives"} unassigned.
          </p>
          <DangerButton
            className="mt-2"
            onConfirm={() => {
              update((draft) => {
                draft.companyObjectives = (draft.companyObjectives ?? []).filter(
                  (entry) => entry.id !== company.id,
                );
                for (const objective of draft.objectives) {
                  if (objective.companyId === company.id) objective.companyId = undefined;
                }
              });
              onClose();
            }}
          >
            Delete company objective
          </DangerButton>
        </div>
      ) : null}
    </Dialog>
  );
}

function ObjectiveColumn({
  objective,
  docYear,
  palette,
  departmentName,
  departments,
  canAssign,
}: {
  objective: Objective;
  docYear: number;
  palette: { label: string; base: string; soft: string; deep: string };
  departmentName?: string;
  departments: Department[];
  canAssign: boolean;
}) {
  const update = usePlan((state) => state.update);
  const progress = objectiveProgress(objective);

  return (
    <section>
      <div className="flex items-center gap-2 pt-3">
        <span className="font-mono text-[9px] uppercase tracking-[0.02em] text-muted">
          department objective{departmentName ? ` · ${departmentName}` : ""}
        </span>
        <span className="ml-auto" />
        {canAssign ? (
          <select
            aria-label="Department"
            value={objective.departmentId ?? ""}
            onChange={(event) =>
              update((draft) => {
                const item = draft.objectives.find((o) => o.id === objective.id);
                if (item) item.departmentId = event.target.value || undefined;
              })
            }
            className="h-6 max-w-[160px] rounded-[1px] border-0 bg-transparent px-1 font-mono text-[10px] text-muted hover:bg-ink/5 focus:outline-none"
          >
            <option value="">Unassigned</option>
            {departments.map((department) => (
              <option key={department.id} value={department.id}>
                {department.name}
              </option>
            ))}
          </select>
        ) : null}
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
          <KeyResultBlock
            key={kr.id}
            kr={kr}
            docYear={docYear}
            palette={palette}
          />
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
  kr,
  docYear,
  palette,
}: {
  kr: KeyResult;
  docYear: number;
  palette: { label: string; base: string; soft: string; deep: string };
}) {
  const update = usePlan((state) => state.update);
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
              ? "no key initiatives yet"
              : `${kr.actions.filter((action) => action.status === "done").length} of ${kr.actions.length} key initiatives done`}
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
                aria-label="Key initiative title"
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
                  aria-label="Key initiative start"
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
                  aria-label="Key initiative end"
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
              aria-label="Key initiative status"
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
              aria-label="Remove key initiative"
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
          <Plus size={11} /> Add key initiative
        </button>
      </div>
    </div>
  );
}
