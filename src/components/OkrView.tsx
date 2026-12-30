"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import {
  Building2,
  Check,
  ChevronDown,
  ChevronRight,
  EllipsisVertical,
  Plus,
  Search,
  Target,
  Users,
  X,
} from "lucide-react";
import clsx from "clsx";
import { usePlan } from "@/lib/store";
import {
  COMPANY_COLORS,
  COMPANY_COLOR_ORDER,
  KR_HEALTH,
  KR_HEALTH_ORDER,
  STATUS,
  STATUS_ORDER,
} from "@/lib/colors";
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
  Action,
  CompanyColor,
  CompanyObjective,
  Department,
  KeyResult,
  KeyResultHealth,
  Objective,
  Status,
} from "@/lib/types";
import {
  Button,
  DangerButton,
  Dialog,
  Field,
  inputClass,
} from "./ui";
import {
  QuarterlyEditor,
  QUARTER_KEYS,
  saveQuarterSelection,
  storedQuarterSelection,
  toggleQuarterSelection,
  type QuarterKey,
} from "./QuarterUpdates";

type Filter = "all" | "open" | "done";
type Grouping = "company" | "department";

const DEPARTMENT_SECTION = {
  base: "#8F8A7E",
  soft: "#EFEDE6",
  deep: "#3F423E",
};

type OkrSection =
  | {
      kind: "company";
      key: string;
      company: CompanyObjective;
      title: string;
      objectives: Objective[];
    }
  | {
      kind: "department";
      key: string;
      department: Department;
      title: string;
      objectives: Objective[];
    };

export function OkrView() {
  const storedDoc = usePlan((state) => state.doc);
  const activeDepartment = usePlan((state) => state.activeDepartment);
  const role = usePlan((state) => state.role);
  const update = usePlan((state) => state.update);
  const select = usePlan((state) => state.select);
  const setView = usePlan((state) => state.setView);

  const [closedCompanies, setClosedCompanies] = useState<string[]>([]);
  const [closedDepartments, setClosedDepartments] = useState<string[]>([]);
  const [groupBy, setGroupBy] = useState<Grouping>("company");
  const departmentRef = useRef(activeDepartment);

  const [openObjectives, setOpenObjectives] = useState<string[]>([]);
  const [closedKrs, setClosedKrs] = useState<string[]>([]);
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState<Filter>("all");
  const [showComments, setShowComments] = useState(false);
  const [commentQuarters, setCommentQuarters] = useState<QuarterKey[]>(storedQuarterSelection);
  const [editingUpdate, setEditingUpdate] = useState<string | null>(null);
  const [menu, setMenu] = useState<string | null>(null);
  const [companyEditor, setCompanyEditor] = useState<CompanyObjective | "new" | null>(null);
  const [objectiveEditor, setObjectiveEditor] = useState<string | null>(null);
  const [krEditor, setKrEditor] = useState<{ objectiveId: string; krId: string } | null>(null);
  const [companyPicker, setCompanyPicker] = useState(false);

  useEffect(() => {
    if (departmentRef.current === activeDepartment) return;
    departmentRef.current = activeDepartment;
    // Arriving in a department always starts with every company objective
    // open and every department objective closed.
    setClosedCompanies([]);
    setClosedDepartments([]);
    setOpenObjectives([]);
    setClosedKrs([]);
  }, [activeDepartment]);

  useEffect(() => {
    saveQuarterSelection(commentQuarters);
  }, [commentQuarters]);

  const toggleQuarter = (key: QuarterKey) => {
    setCommentQuarters((keys) => toggleQuarterSelection(keys, key));
  };

  const doc = useMemo(
    () => filterDocByDepartment(storedDoc, activeDepartment),
    [storedDoc, activeDepartment],
  );
  const department = findDepartment(doc, activeDepartment ?? undefined);
  const groups = getCompanyGroups(doc, {
    hideEmpty: Boolean(activeDepartment),
    keep: department?.companyIds,
  });
  const sections: OkrSection[] = (() => {
    if (groupBy === "company") {
      return groups.map(({ company, objectives }) => ({
        kind: "company" as const,
        key: company.id,
        company,
        title: company.title,
        objectives,
      }));
    }

    const departments = doc.departments ?? [];
    const list: OkrSection[] = departments
      .map((dept) => ({
        kind: "department" as const,
        key: dept.id,
        department: dept,
        title: dept.name,
        objectives: doc.objectives.filter(
          (objective) => objective.departmentId === dept.id,
        ),
      }))
      .filter((section) => section.objectives.length > 0);

    const unassigned = doc.objectives.filter(
      (objective) =>
        !objective.departmentId ||
        !departments.some((dept) => dept.id === objective.departmentId),
    );
    if (unassigned.length > 0) {
      list.push({
        kind: "department",
        key: "dept-unassigned",
        department: { id: "dept-unassigned", name: "Unassigned" },
        title: "Unassigned",
        objectives: unassigned,
      });
    }
    return list;
  })();
  const isAdmin = role?.kind === "admin";
  const isCeo = role?.kind === "ceo";
  const canManageCompany = isAdmin || isCeo;
  const canAdd = canManageCompany || canEditDepartment(role, activeDepartment ?? undefined);
  const availableCompanies = (doc.companyObjectives ?? []).filter(
    (company) =>
      !(department?.companyIds ?? []).includes(company.id) &&
      !doc.objectives.some((objective) => objective.companyId === company.id),
  );
  const needle = query.trim().toLowerCase();

  const toggleIn = (
    setter: React.Dispatch<React.SetStateAction<string[]>>,
    key: string,
  ) =>
    setter((keys) =>
      keys.includes(key) ? keys.filter((item) => item !== key) : [...keys, key],
    );

  const searching = needle.length > 0;
  const searchPattern = searching ? new RegExp(escapeRegExp(needle), "i") : null;
  const textOk = (text: string) => !searchPattern || searchPattern.test(text);
  const statusOk = (action: Action) =>
    filter === "all"
      ? true
      : filter === "open"
        ? action.status !== "implemented"
        : action.status === "implemented";

  const hasVisible = sections.some(
    ({ title, objectives }) =>
      textOk(title) ||
      objectives.some(
        (objective) =>
          textOk(objective.title) ||
          objective.keyResults.some(
            (kr) =>
              textOk(kr.title) || kr.actions.some((action) => textOk(action.title)),
          ),
      ),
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

  const addDepartmentObjective = (departmentId: string) => {
    const id = crypto.randomUUID();
    update((draft) => {
      draft.objectives.push({
        id,
        title: "",
        color: "slate",
        quarter: 0,
        departmentId,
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
        status: "not-started",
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

  const setUpdate = (
    objectiveId: string,
    krId: string | null,
    actionId: string | null,
    text: string,
    quarter: QuarterKey,
  ) => {
    update((draft) => {
      const objective = draft.objectives.find((item) => item.id === objectiveId);
      if (!objective) return;
      const value = text.trim();

      if (!krId) {
        objective.updates ??= {};
        if (value) objective.updates[quarter] = text;
        else delete objective.updates[quarter];
        return;
      }

      const kr = objective.keyResults.find((item) => item.id === krId);
      if (!kr) return;

      if (!actionId) {
        kr.updates ??= {};
        if (value) kr.updates[quarter] = text;
        else delete kr.updates[quarter];
        return;
      }

      const action = kr.actions.find((item) => item.id === actionId);
      if (!action) return;
      action.updates ??= {};
      if (value) action.updates[quarter] = text;
      else delete action.updates[quarter];
    });
    setEditingUpdate(null);
  };

  const toggleAction = (objectiveId: string, actionId: string) => {
    update((draft) => {
      const objective = draft.objectives.find((item) => item.id === objectiveId);
      for (const kr of objective?.keyResults ?? []) {
        const action = kr.actions.find((item) => item.id === actionId);
        if (action) {
          action.status = action.status === "implemented" ? "not-started" : "implemented";
        }
      }
    });
  };

  const setStatus = (objectiveId: string, actionId: string, status: Status) => {
    update((draft) => {
      const objective = draft.objectives.find((item) => item.id === objectiveId);
      for (const kr of objective?.keyResults ?? []) {
        const action = kr.actions.find((item) => item.id === actionId);
        if (action) action.status = status;
      }
    });
  };

  return (
    <div className="h-full overflow-y-auto bg-paper">
      <div className="mx-auto max-w-[1240px] px-5 py-7 md:px-8 md:py-9">
        <div className="border-b border-ink/20 pb-4">
          <h1 className="text-[24px] font-semibold leading-none tracking-[-0.03em]">OKRs</h1>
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
            <button
              type="button"
              onClick={() =>
                setGroupBy(groupBy === "company" ? "department" : "company")
              }
              title={
                groupBy === "company"
                  ? "Grouped by company objective — switch to department"
                  : "Grouped by department — switch to company objective"
              }
              aria-label={
                groupBy === "company"
                  ? "Switch to grouping by department"
                  : "Switch to grouping by company objective"
              }
              className="ml-1 flex size-9 shrink-0 items-center justify-center rounded-[2px] border border-rule bg-sheet text-muted hover:text-ink"
            >
              {groupBy === "company" ? (
                <Building2 size={15} />
              ) : (
                <Users size={15} />
              )}
            </button>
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

            <button
              type="button"
              onClick={() => {
                if (!showComments) {
                  setOpenObjectives(doc.objectives.map((objective) => objective.id));
                  setClosedKrs([]);
                  setClosedCompanies([]);
                  setClosedDepartments([]);
                }
                setShowComments(!showComments);
              }}
              aria-pressed={showComments}
              className={clsx(
                "h-9 shrink-0 rounded-[2px] border px-3 text-[12px]",
                showComments
                  ? "border-ink bg-ink text-sheet"
                  : "border-rule bg-sheet text-muted hover:text-ink",
              )}
            >
              Updates
            </button>

            {showComments ? (
              <div className="flex h-9 shrink-0 rounded-[2px] border border-rule bg-sheet p-[2px]">
                {QUARTER_KEYS.map((key) => (
                  <button
                    key={key}
                    type="button"
                    onClick={() => toggleQuarter(key)}
                    aria-pressed={commentQuarters.includes(key)}
                    title={`Show Q${key} updates`}
                    className={clsx(
                      "h-full rounded-[1px] px-2.5 font-mono text-[11px]",
                      commentQuarters.includes(key)
                        ? "bg-ink text-sheet"
                        : "text-muted hover:text-ink",
                    )}
                  >
                    Q{key}
                  </button>
                ))}
              </div>
            ) : null}
          </div>
        </div>

        {sections.length === 0 || (searching && !hasVisible) ? (
          <p className="py-12 text-center text-[13px] text-muted">Nothing matches.</p>
        ) : null}

        {sections.map((section) => {
          const company = section.kind === "company" ? section.company : null;
          const dept = section.kind === "department" ? section.department : null;
          const palette = company
            ? COMPANY_COLORS[company.color]
            : DEPARTMENT_SECTION;
          const editableCompany = Boolean(
            company && company.id !== "unassigned" && canManageCompany,
          );
          const sectionText = textOk(section.title);
          const sectionObjectives = section.objectives
            .map((objective) => {
              const objectiveText = textOk(objective.title);
              const krRows = objective.keyResults
                .map((kr) => {
                  const krText = textOk(kr.title);
                  const actions = kr.actions.filter(
                    (action) => statusOk(action) && (krText || textOk(action.title)),
                  );
                  return { kr, actions, visible: krText || actions.length > 0 };
                })
                .filter((row) => !searching || row.visible);
              return { objective, krRows, visible: objectiveText || krRows.length > 0 };
            })
            .filter((row) => !searching || row.visible);
          const sectionVisible =
            !searching || sectionText || sectionObjectives.length > 0;
          if (!sectionVisible) return null;
          const sectionId = company?.id ?? dept?.id ?? section.key;
          const sectionOpen = searching
            ? true
            : company
              ? !closedCompanies.includes(company.id)
              : !closedDepartments.includes(dept?.id ?? "");
          const countLabel = company
            ? `${section.objectives.length} department ${
                section.objectives.length === 1 ? "objective" : "objectives"
              }`
            : `${section.objectives.length} ${
                section.objectives.length === 1 ? "objective" : "objectives"
              }${dept?.owner ? ` · ${dept.owner}` : ""}`;
          return (
            <section
              key={section.key}
              className="mt-7 border-l-[6px]"
              style={{ borderColor: palette.base }}
            >
              <div className="flex items-center" style={{ backgroundColor: palette.soft }}>
                <button
                  type="button"
                  aria-expanded={sectionOpen}
                  onClick={() =>
                    toggleIn(
                      company ? setClosedCompanies : setClosedDepartments,
                      sectionId,
                    )
                  }
                  className="flex min-w-0 flex-1 items-center gap-2 px-4 py-2.5 text-left"
                >
                  <span className="shrink-0" style={{ color: palette.deep }}>
                    {sectionOpen ? <ChevronDown size={18} /> : <ChevronRight size={18} />}
                  </span>
                  <span
                    className="font-mono text-[9.5px] font-medium uppercase tracking-[0.04em]"
                    style={{ color: palette.deep }}
                  >
                    {company ? "company objective" : "department"}
                  </span>
                  <h2
                    className="min-w-0 break-words text-[20px] font-semibold tracking-[-0.02em]"
                    style={{ color: palette.deep }}
                  >
                    <Highlight
                      text={
                        section.title ||
                        (company ? "Untitled company objective" : "Untitled department")
                      }
                      needle={needle}
                    />
                  </h2>
                  <span
                    className="ml-auto shrink-0 font-mono text-[10.5px]"
                    style={{ color: palette.deep }}
                  >
                    {countLabel}
                  </span>
                </button>
                {company && editableCompany ? (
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

              {sectionOpen ? (
                <div>
                  {showComments ? (
                    <div className="grid grid-cols-[minmax(0,1fr)_150px_minmax(0,1fr)] border-t border-rule/40 bg-paper/70">
                      <div className="px-4 py-1.5 font-mono text-[9px] uppercase tracking-[0.04em] text-muted">
                        items
                      </div>
                      <div className="border-l border-rule/40 px-3 py-1.5 font-mono text-[9px] uppercase tracking-[0.04em] text-muted">
                        status
                      </div>
                      <div className="border-l border-rule/40 px-4 py-1.5 font-mono text-[9px] uppercase tracking-[0.04em] text-muted">
                        {commentQuarters.map((quarter) => `Q${quarter}`).join(" · ")} update
                        {commentQuarters.length > 1 ? "s" : ""}
                      </div>
                    </div>
                  ) : null}
                  {sectionObjectives.map(({ objective, krRows }) => {
                    const teamOpen = searching ? true : openObjectives.includes(objective.id);
                    const progress = objectiveProgress(objective);
                    const editable = canEditDepartment(role, objective.departmentId);
                    const objectiveCompany = (doc.companyObjectives ?? []).find(
                      (entry) => entry.id === objective.companyId,
                    );
                    return (
                      <div key={objective.id}>
                        <div
                          className={clsx(
                            "border-t border-rule/40",
                            showComments &&
                              "grid grid-cols-[minmax(0,1fr)_150px_minmax(0,1fr)]",
                          )}
                        >
                          <div className="flex items-center">
                          <button
                            type="button"
                            aria-expanded={teamOpen}
                            onClick={() => toggleIn(setOpenObjectives, objective.id)}
                            className="flex min-w-0 flex-1 items-center gap-2 px-4 py-2.5 text-left"
                          >
                            <span className="shrink-0 text-muted">
                              {teamOpen ? <ChevronDown size={17} /> : <ChevronRight size={17} />}
                            </span>
                            <span className="min-w-0 flex-1">
                              <span className="block font-mono text-[9.5px] uppercase tracking-[0.04em] text-muted">
                                department objective
                                {company && !activeDepartment && departmentOf(doc, objective)
                                  ? ` · ${departmentOf(doc, objective)?.name}`
                                  : ""}
                                {!company && objectiveCompany ? (
                                  <span
                                    style={{
                                      color: COMPANY_COLORS[objectiveCompany.color].deep,
                                    }}
                                  >
                                    {" · "}
                                    {objectiveCompany.title}
                                  </span>
                                ) : null}
                              </span>
                              <span className="mt-0.5 block break-words text-[19px] font-semibold leading-tight tracking-[-0.02em]">
                                <Highlight
                                  text={objective.title || "Untitled objective"}
                                  needle={needle}
                                />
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
                          {showComments ? (
                            <div className="border-l border-rule/40" />
                          ) : null}
                          {showComments ? (
                            <div className="min-w-0 divide-y divide-rule/30">
                              {commentQuarters.map((quarter) => (
                                <UpdateCell
                                  key={quarter}
                                  label={`Q${quarter}`}
                                  text={objective.updates?.[quarter]}
                                  readOnly={!editable}
                                  editing={
                                    editingUpdate === `obj:${objective.id}:${quarter}`
                                  }
                                  onStart={() =>
                                    setEditingUpdate(`obj:${objective.id}:${quarter}`)
                                  }
                                  onCancel={() => setEditingUpdate(null)}
                                  onSave={(text) =>
                                    setUpdate(objective.id, null, null, text, quarter)
                                  }
                                />
                              ))}
                            </div>
                          ) : null}
                        </div>

                        {teamOpen
                          ? krRows.map(({ kr, actions }) => {
                              const krOpen = searching ? true : !closedKrs.includes(kr.id);
                              const counts = krCounts(kr);
                              return (
                                <div key={kr.id}>
                                  <div
                                    className={clsx(
                                      "border-t border-rule/60",
                                      showComments &&
                                        "grid grid-cols-[minmax(0,1fr)_150px_minmax(0,1fr)]",
                                    )}
                                  >
                                    <div className="flex items-center">
                                    <button
                                      type="button"
                                      aria-expanded={krOpen}
                                      onClick={() => toggleIn(setClosedKrs, kr.id)}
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
                                        <span className="mt-0.5 block break-words text-[14.5px] font-semibold leading-snug">
                                          <Highlight
                                            text={kr.title || "Untitled key result"}
                                            needle={needle}
                                          />
                                        </span>
                                        {kr.metric ? (
                                          <span className="mt-0.5 block font-mono text-[10px] text-muted">
                                            {kr.metric.start} → {kr.metric.current} →{" "}
                                            {kr.metric.target}
                                            {kr.metric.unit ? ` ${kr.metric.unit}` : ""}
                                          </span>
                                        ) : null}
                                      </span>
                                      {kr.health ? <HealthPill health={kr.health} /> : null}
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
                                    {showComments ? (
                                      <div className="border-l border-rule/40" />
                                    ) : null}
                                    {showComments ? (
                                      <div className="min-w-0 divide-y divide-rule/30">
                                        {commentQuarters.map((quarter) => (
                                          <UpdateCell
                                            key={quarter}
                                            label={`Q${quarter}`}
                                            text={kr.updates?.[quarter]}
                                            readOnly={!editable}
                                            editing={
                                              editingUpdate ===
                                              `kr:${kr.id}:${quarter}`
                                            }
                                            onStart={() =>
                                              setEditingUpdate(
                                                `kr:${kr.id}:${quarter}`,
                                              )
                                            }
                                            onCancel={() => setEditingUpdate(null)}
                                            onSave={(text) =>
                                              setUpdate(
                                                objective.id,
                                                kr.id,
                                                null,
                                                text,
                                                quarter,
                                              )
                                            }
                                          />
                                        ))}
                                      </div>
                                    ) : null}
                                  </div>

                                  {krOpen ? (
                                    <>
                                      {actions.map((action) => (
                                        <div
                                          key={action.id}
                                          className={clsx(
                                            "border-t border-rule/40",
                                            showComments &&
                                              "grid grid-cols-[minmax(0,1fr)_150px_minmax(0,1fr)]",
                                          )}
                                          style={{
                                            backgroundColor: STATUS[action.status].soft,
                                          }}
                                        >
                                          <div className="flex items-start gap-2.5 py-2.5 pl-10 pr-4">
                                          <button
                                            type="button"
                                            onClick={() => toggleAction(objective.id, action.id)}
                                            aria-label={`Mark ${action.title} done`}
                                            className={clsx(
                                              "mt-[1px] flex size-[18px] shrink-0 items-center justify-center rounded-[2px] border",
                                              action.status === "implemented"
                                                ? "border-transparent bg-[#5B7355] text-sheet"
                                                : "border-ink/25 bg-sheet",
                                            )}
                                          >
                                            {action.status === "implemented" ? (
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
                                            <span className="block text-[14px] leading-snug">
                                              <Highlight
                                                text={action.title || "Untitled initiative"}
                                                needle={needle}
                                              />
                                            </span>
                                            <span className="mt-0.5 block font-mono text-[11px] text-muted">
                                              Due {formatDayMonth(action.end)}
                                            </span>
                                          </button>
                                          {!showComments ? (
                                            <StatusSelect
                                              status={action.status}
                                              disabled={!editable}
                                              onChange={(status) =>
                                                setStatus(objective.id, action.id, status)
                                              }
                                            />
                                          ) : null}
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
                                          {showComments ? (
                                            <div className="border-l border-rule/40 px-3 py-2.5">
                                              <StatusSelect
                                                status={action.status}
                                                disabled={!editable}
                                                onChange={(status) =>
                                                  setStatus(objective.id, action.id, status)
                                                }
                                              />
                                            </div>
                                          ) : null}
                                          {showComments ? (
                                            <div className="min-w-0 divide-y divide-rule/30">
                                              {commentQuarters.map((quarter) => (
                                                <UpdateCell
                                                  key={quarter}
                                                  label={`Q${quarter}`}
                                                  text={action.updates?.[quarter]}
                                                  readOnly={!editable}
                                                  editing={
                                                    editingUpdate ===
                                                    `action:${action.id}:${quarter}`
                                                  }
                                                  onStart={() =>
                                                    setEditingUpdate(
                                                      `action:${action.id}:${quarter}`,
                                                    )
                                                  }
                                                  onCancel={() =>
                                                    setEditingUpdate(null)
                                                  }
                                                  onSave={(text) =>
                                                    setUpdate(
                                                      objective.id,
                                                      kr.id,
                                                      action.id,
                                                      text,
                                                      quarter,
                                                    )
                                                  }
                                                />
                                              ))}
                                            </div>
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

                        {teamOpen && canAdd && !searching && !showComments ? (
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

                  {company && canAdd && !searching && !showComments ? (
                    <button
                      type="button"
                      onClick={() => addObjective(company.id)}
                      className="flex w-full items-center gap-1.5 border-t border-dashed border-rule px-4 py-2.5 text-[12px] text-muted hover:text-ink"
                    >
                      <Plus size={12} /> Add department objective
                    </button>
                  ) : null}
                  {!company &&
                  dept &&
                  !activeDepartment &&
                  canManageCompany &&
                  !searching &&
                  !showComments ? (
                    <button
                      type="button"
                      onClick={() => addDepartmentObjective(dept.id)}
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

        {activeDepartment && canAdd && !searching ? (
          <button
            type="button"
            onClick={() => setCompanyPicker(true)}
            className="mt-8 flex items-center gap-1.5 border-t border-dashed border-rule py-3 text-[12.5px] text-muted hover:text-ink"
          >
            <Plus size={13} /> Add company objective to {department?.name ?? "this department"}
          </button>
        ) : null}

        {isCeo && !activeDepartment && !searching ? (
          <button
            type="button"
            onClick={() => setCompanyEditor("new")}
            className="mt-8 flex items-center gap-1.5 border-t border-rule py-3 text-[12.5px] text-muted hover:text-ink"
          >
            <Plus size={13} /> New company objective
          </button>
        ) : null}

        <button
          type="button"
          onClick={() => setView("company")}
          className="mt-10 flex w-full items-start gap-3 border-t border-rule pt-4 text-left"
        >
          <Target size={16} className="mt-0.5 shrink-0 text-muted" />
          <span className="min-w-0 flex-1">
            <span className="block font-mono text-[9px] uppercase tracking-[0.04em] text-muted">
              company strategy
            </span>
            <span className="mt-0.5 block text-[13px] font-medium">
              See all company objectives
            </span>
            <span className="mt-0.5 block text-[11.5px] leading-relaxed text-muted">
              {isCeo
                ? "The CEO's objectives and key results"
                : "The CEO's objectives and key results — read-only"}
            </span>
          </span>
          <span aria-hidden className="shrink-0 text-muted">
            →
          </span>
        </button>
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

function HealthPill({ health }: { health: KeyResultHealth }) {
  const config = KR_HEALTH[health];
  return (
    <span
      className="shrink-0 rounded-[2px] px-1.5 py-0.5 font-mono text-[9px] uppercase tracking-[0.04em]"
      style={{ backgroundColor: config.soft, color: config.color }}
    >
      {config.label}
    </span>
  );
}

function StatusSelect({
  status,
  disabled,
  onChange,
}: {
  status: Status;
  disabled: boolean;
  onChange: (status: Status) => void;
}) {
  const config = STATUS[status];
  return (
    <select
      value={status}
      disabled={disabled}
      onChange={(event) => onChange(event.target.value as Status)}
      aria-label="Status"
      className="h-6 max-w-[130px] shrink-0 rounded-[2px] border px-1 font-mono text-[10px] uppercase tracking-[0.02em] focus:outline-none disabled:opacity-60"
      style={{
        borderColor: config.color,
        backgroundColor: config.soft,
        color: config.color,
      }}
    >
      {STATUS_ORDER.map((key) => (
        <option key={key} value={key}>
          {STATUS[key].label}
        </option>
      ))}
    </select>
  );
}

function UpdateCell({
  text,
  label,
  readOnly,
  editing,
  onStart,
  onCancel,
  onSave,
}: {
  text?: string;
  label?: string;
  readOnly: boolean;
  editing: boolean;
  onStart: () => void;
  onCancel: () => void;
  onSave: (text: string) => void;
}) {
  const [draft, setDraft] = useState(text ?? "");
  const cancelled = useRef(false);

  const start = () => {
    setDraft(text ?? "");
    cancelled.current = false;
    onStart();
  };

  const commit = () => {
    if (cancelled.current) {
      cancelled.current = false;
      return;
    }
    onSave(draft);
  };

  if (editing) {
    return (
      <div className="border-l border-rule/40 bg-paper/40 px-3 py-2">
        {label ? (
          <p className="mb-1 font-mono text-[9px] uppercase tracking-[0.04em] text-muted/60">
            {label} update
          </p>
        ) : null}
        <textarea
          autoFocus
          rows={4}
          value={draft}
          onChange={(event) => setDraft(event.target.value)}
          onBlur={commit}
          onKeyDown={(event) => {
            if (event.key === "Escape") {
              cancelled.current = true;
              onCancel();
            }
            if ((event.metaKey || event.ctrlKey) && event.key === "Enter") {
              event.currentTarget.blur();
            }
          }}
          placeholder="What moved this quarter?"
          className="w-full resize-y rounded-[2px] border border-ink/25 bg-sheet px-2 py-1.5 text-[12.5px] leading-relaxed focus:border-ink/50 focus:outline-none"
        />
        <p className="mt-1 font-mono text-[10px] text-muted/70">
          Saves when you click away · Esc cancels
        </p>
      </div>
    );
  }

  const clean = text?.trim();

  if (readOnly) {
    return (
      <div className="border-l border-rule/40 px-4 py-2.5">
        {label ? (
          <p className="mb-1 font-mono text-[9px] uppercase tracking-[0.04em] text-muted/60">
            {label} update
          </p>
        ) : null}
        {clean ? (
          <p className="whitespace-pre-wrap text-[12.5px] leading-relaxed">{clean}</p>
        ) : (
          <span className="font-mono text-[11px] text-muted/40">—</span>
        )}
      </div>
    );
  }

  return (
    <div className="border-l border-rule/40 px-4 py-2">
      {label ? (
        <p className="mb-1 font-mono text-[9px] uppercase tracking-[0.04em] text-muted/60">
          {label} update
        </p>
      ) : null}
      <button
        type="button"
        onClick={start}
        className="block w-full rounded-[2px] px-1 py-0.5 text-left hover:bg-paper/70"
      >
        {clean ? (
          <span className="whitespace-pre-wrap text-[12.5px] leading-relaxed">
            {clean}
          </span>
        ) : (
          <span className="font-mono text-[11px] text-muted/50">+ Add update</span>
        )}
      </button>
    </div>
  );
}

function escapeRegExp(value: string) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function Highlight({ text, needle }: { text: string; needle: string }) {
  if (!needle) return <>{text}</>;
  const pattern = new RegExp(escapeRegExp(needle), "gi");
  const parts: React.ReactNode[] = [];
  let at = 0;
  for (const match of text.matchAll(pattern)) {
    const index = match.index ?? 0;
    if (index > at) parts.push(text.slice(at, index));
    parts.push(
      <mark
        key={`${index}-${at}`}
        className="rounded-[1px] bg-[#F2E3A6] px-0.5 text-ink"
      >
        {match[0]}
      </mark>,
    );
    at = index + match[0].length;
  }
  if (at < text.length) parts.push(text.slice(at));
  return <>{parts}</>;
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

        <QuarterlyEditor
          value={objective.updates}
          onChange={(next) =>
            update((draft) => {
              const item = draft.objectives.find((entry) => entry.id === objectiveId);
              if (item) item.updates = next;
            })
          }
        />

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
  const [health, setHealth] = useState<KeyResultHealth>(kr?.health ?? "on-target");
  const [start, setStart] = useState(
    kr?.metric ? String(kr.metric.start) : "",
  );
  const [current, setCurrent] = useState(
    kr?.metric ? String(kr.metric.current) : "",
  );
  const [target, setTarget] = useState(
    kr?.metric ? String(kr.metric.target) : "",
  );
  const [unit, setUnit] = useState(kr?.metric?.unit ?? "");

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
      item.health = health;
      const hasMetric = start !== "" && current !== "" && target !== "";
      if (hasMetric) {
        item.metric = {
          start: Number(start),
          current: Number(current),
          target: Number(target),
          unit: unit.trim() || undefined,
        };
      } else {
        delete item.metric;
      }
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
        <div className="grid gap-3 sm:grid-cols-2">
          <Field label="Due">
            <input
              type="date"
              value={due}
              onChange={(event) => setDue(event.target.value)}
              className={inputClass}
            />
          </Field>

          <Field label="Health">
            <select
              value={health}
              onChange={(event) => setHealth(event.target.value as KeyResultHealth)}
              className={inputClass}
            >
              {KR_HEALTH_ORDER.map((key) => (
                <option key={key} value={key}>
                  {KR_HEALTH[key].label}
                </option>
              ))}
            </select>
          </Field>
        </div>

        <Field
          label="Target"
          hint="Start → current → target. Progress is calculated from these numbers."
        >
          <div className="grid grid-cols-4 gap-2">
            <input
              type="number"
              value={start}
              onChange={(event) => setStart(event.target.value)}
              placeholder="Start"
              aria-label="Start value"
              className={inputClass}
            />
            <input
              type="number"
              value={current}
              onChange={(event) => setCurrent(event.target.value)}
              placeholder="Current"
              aria-label="Current value"
              className={inputClass}
            />
            <input
              type="number"
              value={target}
              onChange={(event) => setTarget(event.target.value)}
              placeholder="Target"
              aria-label="Target value"
              className={inputClass}
            />
            <input
              value={unit}
              onChange={(event) => setUnit(event.target.value)}
              placeholder="Unit"
              aria-label="Unit"
              className={inputClass}
            />
          </div>
        </Field>

        <QuarterlyEditor
          value={kr.updates}
          onChange={(next) =>
            update((draft) => {
              const item = draft.objectives
                .find((entry) => entry.id === objectiveId)
                ?.keyResults.find((entry) => entry.id === krId);
              if (item) item.updates = next;
            })
          }
        />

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

