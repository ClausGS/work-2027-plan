"use client";

import { useMemo, useState } from "react";
import {
  Check,
  ChevronDown,
  ChevronRight,
  EllipsisVertical,
  Plus,
  Search,
  X,
} from "lucide-react";
import clsx from "clsx";
import { usePlan } from "@/lib/store";
import { COMPANY_COLORS, COMPANY_COLOR_ORDER } from "@/lib/colors";
import { getCompanyGroups } from "@/lib/companies";
import {
  canEditDepartment,
  departmentOf,
  filterDocByDepartment,
  findDepartment,
} from "@/lib/departments";
import { krCounts, objectiveProgress } from "@/lib/rows";
import { addDays, formatDayMonth, todayIso } from "@/lib/date";
import type {
  CompanyColor,
  CompanyObjective,
  Department,
  KeyResult,
} from "@/lib/types";
import {
  Button,
  DangerButton,
  Dialog,
  Field,
  inputClass,
} from "./ui";

type Filter = "all" | "open" | "done";

export function OkrView() {
  const storedDoc = usePlan((state) => state.doc);
  const activeDepartment = usePlan((state) => state.activeDepartment);
  const role = usePlan((state) => state.role);
  const update = usePlan((state) => state.update);
  const select = usePlan((state) => state.select);

  const [collapsed, setCollapsed] = useState<string[]>([]);
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState<Filter>("all");
  const [menu, setMenu] = useState<string | null>(null);
  const [companyEditor, setCompanyEditor] = useState<CompanyObjective | "new" | null>(null);
  const [objectiveEditor, setObjectiveEditor] = useState<string | null>(null);
  const [krEditor, setKrEditor] = useState<{ objectiveId: string; krId: string } | null>(null);
  const [companyPicker, setCompanyPicker] = useState(false);

  const doc = useMemo(
    () => filterDocByDepartment(storedDoc, activeDepartment),
    [storedDoc, activeDepartment],
  );
  const department = findDepartment(doc, activeDepartment ?? undefined);
  const groups = getCompanyGroups(doc, {
    hideEmpty: Boolean(activeDepartment),
    keep: department?.companyIds,
  });
  const isAdmin = role?.kind === "admin";
  const canAdd = isAdmin || canEditDepartment(role, activeDepartment ?? undefined);
  const availableCompanies = (doc.companyObjectives ?? []).filter(
    (company) =>
      !(department?.companyIds ?? []).includes(company.id) &&
      !doc.objectives.some((objective) => objective.companyId === company.id),
  );
  const needle = query.trim().toLowerCase();
  const filtering = filter !== "all" || Boolean(needle);

  const toggle = (key: string) =>
    setCollapsed((keys) =>
      keys.includes(key) ? keys.filter((item) => item !== key) : [...keys, key],
    );

  const addObjective = (companyId: string) => {
    const id = crypto.randomUUID();
    update((draft) => {
      draft.objectives.push({
        id,
        title: "",
        color: "slate",
        quarter: 0,
        companyId,
        departmentId: activeDepartment ?? undefined,
        keyResults: [],
      });
    });
    setObjectiveEditor(id);
  };

  const addKeyResult = (objectiveId: string) => {
    const id = crypto.randomUUID();
    update((draft) => {
      const objective = draft.objectives.find((item) => item.id === objectiveId);
      if (!objective) return;
      objective.keyResults.push({
        id,
        title: "",
        due: `${draft.year}-12-31`,
        actions: [],
      });
    });
    setKrEditor({ objectiveId, krId: id });
  };

  const addAction = (objectiveId: string, krId: string) => {
    const id = crypto.randomUUID();
    const start = todayIso().startsWith(String(doc.year)) ? todayIso() : `${doc.year}-01-05`;
    update((draft) => {
      const objective = draft.objectives.find((item) => item.id === objectiveId);
      const kr = objective?.keyResults.find((item) => item.id === krId);
      if (!kr) return;
      kr.actions.push({
        id,
        title: "New key initiative",
        start,
        end: addDays(start, 4),
        status: "planned",
      });
    });
    select({ type: "action", id, objectiveId });
  };

  const addCompanyToDepartment = (companyId: string) => {
    if (!activeDepartment) return;
    update((draft) => {
      const item = (draft.departments ?? []).find(
        (entry) => entry.id === activeDepartment,
      );
      if (!item) return;
      item.companyIds ??= [];
      if (!item.companyIds.includes(companyId)) item.companyIds.push(companyId);
    });
    setCompanyPicker(false);
  };

  const toggleAction = (objectiveId: string, actionId: string) => {
    update((draft) => {
      const objective = draft.objectives.find((item) => item.id === objectiveId);
      for (const kr of objective?.keyResults ?? []) {
        const action = kr.actions.find((item) => item.id === actionId);
        if (action) action.status = action.status === "done" ? "planned" : "done";
      }
    });
  };

  return (
    <div className="h-full overflow-y-auto bg-paper">
      <div className="mx-auto max-w-[1120px] px-5 py-7 md:px-8 md:py-9">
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

        <div className="sticky top-0 z-30 -mx-5 mt-4 border-b border-rule bg-paper/95 px-5 py-2.5 backdrop-blur md:-mx-8 md:px-8">
          <div className="flex flex-wrap items-center gap-2">
            <label className="relative min-w-[220px] flex-1">
              <Search
                size={14}
                className="pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 text-muted"
              />
              <input
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                placeholder="Find an objective, key result or initiative"
                className="h-9 w-full rounded-[2px] border border-rule bg-sheet pl-8 pr-8 text-[13px] placeholder:text-muted/60 focus:border-ink/30 focus:outline-none"
              />
              {query ? (
                <button
                  type="button"
                  aria-label="Clear search"
                  onClick={() => setQuery("")}
                  className="absolute right-1.5 top-1/2 -translate-y-1/2 p-1 text-muted"
                >
                  <X size={13} />
                </button>
              ) : null}
            </label>
            <div className="flex h-9 shrink-0 rounded-[2px] border border-rule bg-sheet p-[2px]">
              {(
                [
                  ["all", "All"],
                  ["open", "Open"],
                  ["done", "Done"],
                ] as const
              ).map(([value, label]) => (
                <button
                  key={value}
                  type="button"
                  onClick={() => setFilter(value)}
                  className={clsx(
                    "h-full rounded-[1px] px-3 text-[12px]",
                    filter === value ? "bg-ink text-sheet" : "text-muted hover:text-ink",
                  )}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>
        </div>

        {groups.length === 0 ? (
          <p className="py-12 text-center text-[13px] text-muted">Nothing matches.</p>
        ) : null}

        {groups.map(({ company, objectives }) => {
          const palette = COMPANY_COLORS[company.color];
          const companyKey = `company:${company.id}`;
          const companyOpen = !collapsed.includes(companyKey);
          const editableCompany = company.id !== "unassigned" && isAdmin;
          return (
            <section
              key={company.id}
              className="mt-7 border-l-[6px]"
              style={{ borderColor: palette.base }}
            >
              <div className="flex items-center" style={{ backgroundColor: palette.soft }}>
                <button
                  type="button"
                  aria-expanded={companyOpen}
                  onClick={() => toggle(companyKey)}
                  className="flex min-w-0 flex-1 items-center gap-2 px-4 py-2.5 text-left"
                >
                  <span className="shrink-0" style={{ color: palette.deep }}>
                    {companyOpen ? <ChevronDown size={18} /> : <ChevronRight size={18} />}
                  </span>
                  <span
                    className="font-mono text-[9.5px] font-medium uppercase tracking-[0.04em]"
                    style={{ color: palette.deep }}
                  >
                    company objective
                  </span>
                  <h2
                    className="min-w-0 truncate text-[20px] font-semibold tracking-[-0.02em]"
                    style={{ color: palette.deep }}
                  >
                    {company.title || "Untitled company objective"}
                  </h2>
                  <span className="ml-auto shrink-0 font-mono text-[10.5px] text-muted">
                    {objectives.length} department{" "}
                    {objectives.length === 1 ? "objective" : "objectives"}
                  </span>
                </button>
                {editableCompany ? (
                  <Kebab
                    id={`company:${company.id}`}
                    menu={menu}
                    setMenu={setMenu}
                    label={`Actions for ${company.title}`}
                    actions={[
                      {
                        label: "Add department objective",
                        hint: "A new objective under this company",
                        run: () => addObjective(company.id),
                      },
                    ]}
                  />
                ) : null}
              </div>

              {companyOpen && (company.keyResults ?? []).length > 0 ? (
                <div className="border-t border-rule/40 px-4 py-2">
                  <p className="font-mono text-[9px] uppercase tracking-[0.04em] text-muted">
                    company key results
                  </p>
                  <ul className="mt-1 space-y-0.5">
                    {(company.keyResults ?? []).map((kr, index) => (
                      <li key={kr.id} className="flex gap-2 text-[12.5px] leading-snug">
                        <span className="w-3 shrink-0 font-mono text-[10px] text-muted">
                          {index + 1}
                        </span>
                        <span>{kr.title}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              ) : null}

              {companyOpen ? (
                <div>
                  {objectives.map((objective) => {
                    const teamKey = `team:${objective.id}`;
                    const teamOpen = !collapsed.includes(teamKey);
                    const progress = objectiveProgress(objective);
                    const editable = canEditDepartment(role, objective.departmentId);
                    const krs = objective.keyResults.filter(
                      (kr) =>
                        !filtering ||
                        kr.actions.some((action) => matches(action, filter, needle)) ||
                        kr.title.toLowerCase().includes(needle),
                    );
                    return (
                      <div key={objective.id}>
                        <div className="flex items-center border-t border-rule/40">
                          <button
                            type="button"
                            aria-expanded={teamOpen}
                            onClick={() => toggle(teamKey)}
                            className="flex min-w-0 flex-1 items-center gap-2 px-4 py-2.5 text-left"
                          >
                            <span className="shrink-0 text-muted">
                              {teamOpen ? <ChevronDown size={17} /> : <ChevronRight size={17} />}
                            </span>
                            <span className="min-w-0 flex-1">
                              <span className="block font-mono text-[9.5px] uppercase tracking-[0.04em] text-muted">
                                department objective
                                {!activeDepartment && departmentOf(doc, objective)
                                  ? ` · ${departmentOf(doc, objective)?.name}`
                                  : ""}
                              </span>
                              <span className="mt-0.5 block truncate text-[19px] font-semibold leading-tight tracking-[-0.02em]">
                                {objective.title || "Untitled objective"}
                              </span>
                            </span>
                            <span className="shrink-0 font-mono text-[11px] text-muted">
                              {Math.round(progress)}%
                            </span>
                          </button>
                          {editable ? (
                            <Kebab
                              id={`obj:${objective.id}`}
                              menu={menu}
                              setMenu={setMenu}
                              label={`Actions for ${objective.title || "untitled objective"}`}
                              actions={[
                                {
                                  label: "Add key result",
                                  hint: "A measurable outcome",
                                  run: () => addKeyResult(objective.id),
                                },
                                {
                                  label: "Edit department objective",
                                  hint: "Title, department and company",
                                  run: () => setObjectiveEditor(objective.id),
                                },
                              ]}
                            />
                          ) : null}
                        </div>

                        {teamOpen
                          ? krs.map((kr) => {
                              const krKey = `kr:${kr.id}`;
                              const krOpen = !collapsed.includes(krKey);
                              const counts = krCounts(kr);
                              const actions = kr.actions.filter(
                                (action) => !filtering || matches(action, filter, needle),
                              );
                              if (!filtering && kr.actions.length === 0) {
                                // keep empty key results visible
                              }
                              return (
                                <div key={kr.id}>
                                  <div className="flex items-center border-t border-rule/60">
                                    <button
                                      type="button"
                                      aria-expanded={krOpen}
                                      onClick={() => toggle(krKey)}
                                      className="flex min-w-0 flex-1 items-center gap-2 px-4 py-2 text-left"
                                    >
                                      <span className="shrink-0 text-muted">
                                        {krOpen ? (
                                          <ChevronDown size={15} />
                                        ) : (
                                          <ChevronRight size={15} />
                                        )}
                                      </span>
                                      <span className="min-w-0 flex-1">
                                        <span className="block font-mono text-[9.5px] uppercase tracking-[0.04em] text-muted">
                                          key result
                                        </span>
                                        <span className="mt-0.5 block truncate text-[14.5px] font-semibold leading-snug">
                                          {kr.title || "Untitled key result"}
                                        </span>
                                      </span>
                                      <span className="shrink-0 font-mono text-[10.5px] text-muted">
                                        {counts.done}/{counts.total}
                                      </span>
                                    </button>
                                    {editable ? (
                                      <Kebab
                                        id={`kr:${kr.id}`}
                                        menu={menu}
                                        setMenu={setMenu}
                                        label={`Actions for ${kr.title || "untitled key result"}`}
                                        actions={[
                                          {
                                            label: "Add key initiative",
                                            hint: "Work that moves this key result",
                                            run: () => addAction(objective.id, kr.id),
                                          },
                                          {
                                            label: "Edit key result",
                                            hint: "Title and due date",
                                            run: () =>
                                              setKrEditor({
                                                objectiveId: objective.id,
                                                krId: kr.id,
                                              }),
                                          },
                                        ]}
                                      />
                                    ) : null}
                                  </div>

                                  {krOpen ? (
                                    <>
                                      {actions.map((action) => (
                                        <div
                                          key={action.id}
                                          className="flex items-start gap-2.5 border-t border-rule/40 py-2.5 pl-10 pr-4"
                                          style={
                                            action.status === "done"
                                              ? { backgroundColor: "#E6EBE0" }
                                              : undefined
                                          }
                                        >
                                          <button
                                            type="button"
                                            onClick={() => toggleAction(objective.id, action.id)}
                                            aria-label={`Mark ${action.title} done`}
                                            className={clsx(
                                              "mt-[1px] flex size-[18px] shrink-0 items-center justify-center rounded-[2px] border",
                                              action.status === "done"
                                                ? "border-transparent bg-[#5B7355] text-sheet"
                                                : "border-ink/25 bg-sheet",
                                            )}
                                          >
                                            {action.status === "done" ? (
                                              <Check size={12} strokeWidth={3} />
                                            ) : null}
                                          </button>
                                          <button
                                            type="button"
                                            onClick={() =>
                                              select({
                                                type: "action",
                                                id: action.id,
                                                objectiveId: objective.id,
                                              })
                                            }
                                            className="min-w-0 flex-1 text-left"
                                          >
                                            <span
                                              className={clsx(
                                                "block text-[14px] leading-snug",
                                                action.status === "done" && "done-strike",
                                              )}
                                            >
                                              {action.title || "Untitled initiative"}
                                            </span>
                                            <span className="mt-0.5 block font-mono text-[11px] text-muted">
                                              Due {formatDayMonth(action.end)}
                                            </span>
                                          </button>
                                          {editable ? (
                                            <Kebab
                                              id={`action:${action.id}`}
                                              menu={menu}
                                              setMenu={setMenu}
                                              label={`Actions for ${action.title}`}
                                              actions={[
                                                {
                                                  label: "Edit key initiative",
                                                  hint: "Status, dates and notes",
                                                  run: () =>
                                                    select({
                                                      type: "action",
                                                      id: action.id,
                                                      objectiveId: objective.id,
                                                    }),
                                                },
                                              ]}
                                            />
                                          ) : null}
                                        </div>
                                      ))}
                                      {actions.length === 0 ? (
                                        <p className="border-t border-rule/40 py-2 pl-10 text-[12px] text-muted">
                                          No key initiatives.
                                        </p>
                                      ) : null}
                                    </>
                                  ) : null}
                                </div>
                              );
                            })
                          : null}

                        {teamOpen && canAdd ? (
                          <button
                            type="button"
                            onClick={() => addKeyResult(objective.id)}
                            className="flex w-full items-center gap-1.5 border-t border-dashed border-rule py-2 pl-10 text-[12px] text-muted hover:text-ink"
                          >
                            <Plus size={12} /> Add key result
                          </button>
                        ) : null}
                      </div>
                    );
                  })}

                  {canAdd ? (
                    <button
                      type="button"
                      onClick={() => addObjective(company.id)}
                      className="flex w-full items-center gap-1.5 border-t border-dashed border-rule px-4 py-2.5 text-[12px] text-muted hover:text-ink"
                    >
                      <Plus size={12} /> Add department objective
                    </button>
                  ) : null}
                </div>
              ) : null}
            </section>
          );
        })}

        {activeDepartment && canAdd ? (
          <button
            type="button"
            onClick={() => setCompanyPicker(true)}
            className="mt-8 flex items-center gap-1.5 border-t border-dashed border-rule py-3 text-[12.5px] text-muted hover:text-ink"
          >
            <Plus size={13} /> Add company objective to {department?.name ?? "this department"}
          </button>
        ) : null}

        {isAdmin && !activeDepartment ? (
          <button
            type="button"
            onClick={() => setCompanyEditor("new")}
            className="mt-8 flex items-center gap-1.5 border-t border-rule py-3 text-[12.5px] text-muted hover:text-ink"
          >
            <Plus size={13} /> New company objective
          </button>
        ) : null}
      </div>

      {companyPicker ? (
        <Dialog
          open
          onClose={() => setCompanyPicker(false)}
          title="Add company objective"
          description="Choose from the company objectives the CEO has set. Department objectives are added afterwards."
        >
          {availableCompanies.length === 0 ? (
            <p className="py-3 text-[13px] text-muted">
              Every company objective is already in this department.
            </p>
          ) : (
            <div className="divide-y divide-rule/70 border-y border-rule/70">
              {availableCompanies.map((company) => (
                <button
                  key={company.id}
                  type="button"
                  onClick={() => addCompanyToDepartment(company.id)}
                  className="flex w-full items-center gap-3 py-3 text-left hover:bg-paper"
                >
                  <span
                    className="size-3 shrink-0 rounded-[2px]"
                    style={{ backgroundColor: COMPANY_COLORS[company.color].base }}
                  />
                  <span className="min-w-0 flex-1 truncate text-[14px] font-medium">
                    {company.title}
                  </span>
                  <span className="shrink-0 font-mono text-[11px] text-muted">
                    {doc.objectives.filter((o) => o.companyId === company.id).length} dept
                  </span>
                </button>
              ))}
            </div>
          )}
        </Dialog>
      ) : null}

      {companyEditor ? (
        <CompanyDialog
          key={companyEditor === "new" ? "new-company" : companyEditor.id}
          initial={companyEditor}
          onClose={() => setCompanyEditor(null)}
        />
      ) : null}

      {objectiveEditor ? (
        <ObjectiveDialog
          objectiveId={objectiveEditor}
          onClose={() => setObjectiveEditor(null)}
        />
      ) : null}

      {krEditor ? (
        <KeyResultDialog
          objectiveId={krEditor.objectiveId}
          krId={krEditor.krId}
          onClose={() => setKrEditor(null)}
        />
      ) : null}
    </div>
  );
}

function matches(
  action: { title: string; status: string },
  filter: Filter,
  needle: string,
) {
  if (filter === "open" && action.status === "done") return false;
  if (filter === "done" && action.status !== "done") return false;
  if (needle && !action.title.toLowerCase().includes(needle)) return false;
  return true;
}

function Kebab({
  id,
  menu,
  setMenu,
  label,
  actions,
}: {
  id: string;
  menu: string | null;
  setMenu: (value: string | null) => void;
  label: string;
  actions: { label: string; hint: string; run: () => void }[];
}) {
  const open = menu === id;
  return (
    <div className="relative shrink-0">
      <button
        type="button"
        onClick={() => setMenu(open ? null : id)}
        aria-label={label}
        className="mr-2 p-1.5 text-muted hover:text-ink"
      >
        <EllipsisVertical size={15} />
      </button>
      {open ? (
        <>
          <div className="fixed inset-0 z-40" onClick={() => setMenu(null)} />
          <div className="absolute right-2 top-full z-50 w-[236px] border border-rule bg-sheet py-1 shadow-[0_12px_40px_rgba(21,24,26,0.16)]">
            {actions.map((action) => (
              <button
                key={action.label}
                type="button"
                onClick={() => {
                  setMenu(null);
                  action.run();
                }}
                className="flex w-full items-start gap-2.5 px-3 py-2 text-left hover:bg-paper"
              >
                <span>
                  <span className="block text-[12.5px] font-medium">{action.label}</span>
                  <span className="block text-[11px] text-muted">{action.hint}</span>
                </span>
              </button>
            ))}
          </div>
        </>
      ) : null}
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
      description="The company-level outcome. Department objectives and the company key results sit underneath it."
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

function ObjectiveDialog({
  objectiveId,
  onClose,
}: {
  objectiveId: string;
  onClose: () => void;
}) {
  const doc = usePlan((state) => state.doc);
  const update = usePlan((state) => state.update);
  const role = usePlan((state) => state.role);
  const activeDepartment = usePlan((state) => state.activeDepartment);
  const inDepartment = Boolean(activeDepartment);
  const objective = doc.objectives.find((item) => item.id === objectiveId);
  const [title, setTitle] = useState(objective?.title ?? "");
  const [companyId, setCompanyId] = useState(
    objective?.companyId ??
      (role?.kind === "admin" ? "" : (doc.companyObjectives?.[0]?.id ?? "")),
  );
  const [departmentId, setDepartmentId] = useState(objective?.departmentId ?? "");

  if (!objective) return null;

  const save = (event: React.FormEvent) => {
    event.preventDefault();
    update((draft) => {
      const item = draft.objectives.find((entry) => entry.id === objectiveId);
      if (!item) return;
      item.title = title.trim();
      if (!inDepartment) {
        item.companyId = companyId || undefined;
        item.departmentId = departmentId || undefined;
      }
    });
    onClose();
  };

  return (
    <Dialog
      open
      onClose={onClose}
      title="Department objective"
      description="The outcome a department commits to for the year."
    >
      <form onSubmit={save} className="space-y-4">
        {!inDepartment ? (
          <Field
            label="Company objective"
            hint="Chosen from the company objectives the CEO has set."
          >
            <select
              value={companyId}
              onChange={(event) => setCompanyId(event.target.value)}
              className={inputClass}
            >
              {role?.kind === "admin" ? <option value="">Unassigned</option> : null}
              {(doc.companyObjectives ?? []).map((company) => (
                <option key={company.id} value={company.id}>
                  {company.title}
                </option>
              ))}
            </select>
          </Field>
        ) : null}

        <Field label="Department objective" hint="Written by this department.">
          <input
            autoFocus
            value={title}
            onChange={(event) => setTitle(event.target.value)}
            placeholder="Launch three new ranges"
            className={inputClass}
          />
        </Field>

        {role?.kind === "admin" && !inDepartment ? (
          <Field label="Owner department">
            <select
              value={departmentId}
              onChange={(event) => setDepartmentId(event.target.value)}
              className={inputClass}
            >
              <option value="">Unassigned</option>
              {(doc.departments ?? []).map((department: Department) => (
                <option key={department.id} value={department.id}>
                  {department.name}
                </option>
              ))}
            </select>
          </Field>
        ) : null}

        <div className="flex justify-end gap-2 border-t border-rule pt-3.5">
          <Button type="button" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" variant="primary" disabled={!title.trim()}>
            Save
          </Button>
        </div>
      </form>

      <div className="mt-4 border-t border-rule pt-3">
        <p className="text-[11.5px] leading-relaxed text-muted">
          Deleting this objective also removes its {objective.keyResults.length} key{" "}
          {objective.keyResults.length === 1 ? "result" : "results"}.
        </p>
        <DangerButton
          className="mt-2"
          onConfirm={() => {
            update((draft) => {
              draft.objectives = draft.objectives.filter((entry) => entry.id !== objectiveId);
            });
            onClose();
          }}
        >
          Delete objective
        </DangerButton>
      </div>
    </Dialog>
  );
}

function KeyResultDialog({
  objectiveId,
  krId,
  onClose,
}: {
  objectiveId: string;
  krId: string;
  onClose: () => void;
}) {
  const doc = usePlan((state) => state.doc);
  const update = usePlan((state) => state.update);
  const objective = doc.objectives.find((item) => item.id === objectiveId);
  const kr = objective?.keyResults.find((item) => item.id === krId) as KeyResult | undefined;
  const [title, setTitle] = useState(kr?.title ?? "");
  const [due, setDue] = useState(kr?.due ?? `${doc.year}-12-31`);

  if (!kr) return null;

  const save = (event: React.FormEvent) => {
    event.preventDefault();
    update((draft) => {
      const item = draft.objectives
        .find((entry) => entry.id === objectiveId)
        ?.keyResults.find((entry) => entry.id === krId);
      if (!item) return;
      item.title = title.trim();
      item.due = due;
    });
    onClose();
  };

  return (
    <Dialog
      open
      onClose={onClose}
      title="Key result"
      description="What proves the department objective, and by when."
    >
      <form onSubmit={save} className="space-y-4">
        <Field label="Title">
          <input
            autoFocus
            value={title}
            onChange={(event) => setTitle(event.target.value)}
            placeholder="12 of 15 first-round samples approved"
            className={inputClass}
          />
        </Field>
        <Field label="Due">
          <input
            type="date"
            value={due}
            onChange={(event) => setDue(event.target.value)}
            className={inputClass}
          />
        </Field>
        <div className="flex justify-end gap-2 border-t border-rule pt-3.5">
          <Button type="button" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" variant="primary" disabled={!title.trim()}>
            Save
          </Button>
        </div>
      </form>
      <div className="mt-4 border-t border-rule pt-3">
        <p className="text-[11.5px] leading-relaxed text-muted">
          Deleting this also removes its {kr.actions.length} key{" "}
          {kr.actions.length === 1 ? "initiative" : "initiatives"}.
        </p>
        <DangerButton
          className="mt-2"
          onConfirm={() => {
            update((draft) => {
              const item = draft.objectives.find((entry) => entry.id === objectiveId);
              if (item) item.keyResults = item.keyResults.filter((entry) => entry.id !== krId);
            });
            onClose();
          }}
        >
          Delete key result
        </DangerButton>
      </div>
    </Dialog>
  );
}

