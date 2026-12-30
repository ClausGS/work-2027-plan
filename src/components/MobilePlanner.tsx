"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import {
  CalendarDays,
  Check,
  ChevronDown,
  ChevronRight,
  Compass,
  Diamond,
  EllipsisVertical,
  ListTree,
  LogOut,
  Pencil,
  Plus,
  Search,
  Target,
  X,
} from "lucide-react";
import clsx from "clsx";
import { PASS_KEY, usePlan } from "@/lib/store";
import {
  COMPANY_COLORS,
  COMPANY_COLOR_ORDER,
  COLOR_ORDER,
  KR_HEALTH,
  KR_HEALTH_ORDER,
  OBJECTIVE_COLORS,
  STATUS,
} from "@/lib/colors";
import { getCompanyGroups, objectivePalette } from "@/lib/companies";
import { DepartmentSwitcher, DepartmentsPage } from "./Departments";
import { FeedbackButton } from "./Feedback";
import { CompanyObjectivesPage } from "./CompanyObjectives";
import { YearSwitcher } from "./YearSwitcher";
import {
  compileQuarter,
  QuarterlyEditor,
  QUARTER_KEYS,
  saveQuarterSelection,
  storedQuarterSelection,
  toggleQuarterSelection,
  type QuarterKey,
} from "./QuarterUpdates";
import {
  canEditDepartment,
  departmentOf,
  filterDocByDepartment,
  findDepartment,
} from "@/lib/departments";
import { krCounts, objectiveProgress } from "@/lib/rows";
import {
  addDays,
  dayDiff,
  formatDayMonth,
  formatRange,
  formatShort,
  monthNames,
  quarterRange,
  todayIso,
} from "@/lib/date";
import type {
  Action,
  FixedDate,
  KeyResult,
  KeyResultHealth,
  Milestone,
  Objective,
} from "@/lib/types";
import type { AddKind } from "./Header";
import { AutoTextarea } from "./ui";

type Entry = { action: Action; objective?: Objective; kr?: KeyResult };
type Tab = "now" | "tree" | "company" | "dates";
type Filter = "open" | "all" | "done";
type ObjectiveEditTarget =
  | { type: "objective"; objectiveId: string }
  | { type: "keyResult"; objectiveId: string; krId: string };

type EditTarget = { type: "company"; companyId: string } | ObjectiveEditTarget;

const FIXED_LABEL: Record<FixedDate["kind"], string> = {
  event: "Event",
  factory: "Factory",
  holiday: "Holiday",
  review: "Review",
};

function MobileSync() {
  const sync = usePlan((state) => state.sync);
  const role = usePlan((state) => state.role);
  const doc = usePlan((state) => state.doc);
  const [menuOpen, setMenuOpen] = useState(false);
  const identity =
    role?.kind === "admin"
      ? "Admin"
      : role
        ? (doc.departments ?? []).find((item) => item.id === role.departmentId)?.name ??
          "Department"
        : "";
  const label =
    sync === "saving"
      ? `${identity} · saving`
      : sync === "error"
        ? `${identity} · offline`
        : identity;
  const color =
    sync === "saving" ? "#A07329" : sync === "error" ? "#B0422A" : sync === "local" ? "#8A8F88" : "#5B7355";

  return (
    <div className="relative flex items-center">
      <button
        type="button"
        aria-label="Account menu"
        aria-haspopup="menu"
        aria-expanded={menuOpen}
        onClick={() => setMenuOpen((value) => !value)}
        className="flex items-center gap-1.5 font-mono text-[12.5px] text-muted active:text-ink"
      >
        <span
          className="inline-block size-[5px] rounded-full"
          style={{ backgroundColor: color }}
        />
        <span className="max-w-[110px] truncate">{label}</span>
        <ChevronDown size={11} className="text-muted" />
      </button>

      {menuOpen ? (
        <>
          <div
            className="fixed inset-0 z-40"
            onClick={() => setMenuOpen(false)}
          />
          <div className="absolute right-0 top-full z-50 mt-2 w-[232px] border border-rule bg-sheet py-1 shadow-[0_12px_40px_rgba(21,24,26,0.2)]">
            <div className="px-3 py-2">
              <p className="font-mono text-[9px] uppercase tracking-[0.04em] text-muted">
                signed in as
              </p>
              <p className="mt-0.5 text-[13px] font-medium">{identity}</p>
            </div>
            <button
              type="button"
              onClick={() => {
                window.localStorage.removeItem(PASS_KEY);
                window.location.reload();
              }}
              className="flex w-full items-start gap-2.5 border-t border-rule px-3 py-2.5 text-left active:bg-paper"
            >
              <LogOut size={14} className="mt-0.5 shrink-0 text-muted" />
              <span>
                <span className="block text-[12.5px] font-medium">Sign out</span>
                <span className="block text-[11px] text-muted">
                  Clears the passcode from this device
                </span>
              </span>
            </button>
          </div>
        </>
      ) : null}
    </div>
  );
}

function Section({
  title,
  meta,
  action,
  children,
}: {
  title: string;
  meta?: string;
  action?: React.ReactNode;
  children: React.ReactNode;
}) {
  return (
    <section className="mt-6">
      <div className="flex items-baseline gap-2 px-4 pb-1.5">
        <h2 className="text-[13px] font-medium tracking-[0.01em] text-muted">{title}</h2>
        {action ? <div className="ml-auto -mb-1">{action}</div> : null}
        {meta ? (
          <span
            className={
              action
                ? "font-mono text-[12.5px] text-muted/70"
                : "ml-auto font-mono text-[12.5px] text-muted/70"
            }
          >
            {meta}
          </span>
        ) : null}
      </div>
      <div className="border-t border-rule bg-sheet/40">{children}</div>
    </section>
  );
}

function ActionRow({
  entry,
  today,
  grouped = false,
  onOpen,
  onToggle,
  onMenu,
  color = "#53666E",
  showContext = true,
}: {
  entry: Entry;
  today: string;
  grouped?: boolean;
  onOpen: () => void;
  onToggle: () => void;
  onMenu?: () => void;
  color?: string;
  showContext?: boolean;
}) {
  const { action, objective, kr } = entry;
  const done = action.status === "implemented";
  const blocked = action.status === "review";
  const overdue = !done && dayDiff(today, action.end) > 0;

  return (
    <div
      className="flex items-start gap-2.5 border-b border-rule/50 px-4 py-3 last:border-b-0"
      style={{
        backgroundColor: STATUS[action.status].soft,
        ...(done ? { color: OBJECTIVE_COLORS.moss.deep } : {}),
      }}
    >
      <button
        type="button"
        onClick={onToggle}
        aria-label={done ? `Mark ${action.title} not done` : `Mark ${action.title} done`}
        className={clsx(
          "mt-[1px] flex size-[20px] shrink-0 items-center justify-center rounded-[2px] border transition-colors",
          done ? "border-transparent text-sheet" : "border-ink/25 bg-sheet active:border-ink/60",
        )}
        style={{ backgroundColor: done ? STATUS.implemented.color : undefined }}
      >
        {done ? <Check size={13} strokeWidth={3} /> : null}
      </button>

      <button type="button" onClick={onOpen} className="min-w-0 flex-1 text-left">
        <span
          className={clsx(
            "block leading-[1.35]",
            grouped ? "text-[15px]" : "text-[17px]",
          )}
        >
          {action.title || "Untitled initiative"}
        </span>
        <span
          className={
            grouped
              ? "mt-1 flex flex-wrap items-center gap-x-3 gap-y-0.5 text-[13px] text-ink/70"
              : "mt-1 block font-mono text-[12.5px]"
          }
        >
          {showContext ? (
            <span className={clsx("flex min-w-0 items-center gap-1.5", !grouped && "text-muted")}>
              <span
                className="inline-block size-[5px] shrink-0 rounded-full"
                style={{ backgroundColor: color }}
              />
              <span className="truncate">
                {objective
                  ? `${objective.title}${kr && !grouped ? ` · ${kr.title}` : ""}`
                  : "No objective"}
              </span>
            </span>
          ) : null}
          <span
            className={grouped ? undefined : "mt-0.5 block"}
            style={{ color: overdue ? "#B0422A" : undefined }}
          >
            Due {formatDayMonth(action.end)}
            {overdue ? " · overdue" : ""}
            {blocked ? " · blocked" : ""}
          </span>
        </span>
      </button>
      {onMenu ? (
        <button
          type="button"
          onClick={onMenu}
          aria-label={`Actions for ${action.title}`}
          className="-mr-1 mt-0.5 shrink-0 p-1 text-muted/60 active:text-ink"
        >
          <EllipsisVertical size={16} />
        </button>
      ) : (
        <ChevronRight size={16} className="mt-1 shrink-0 text-muted/40" />
      )}
    </div>
  );
}

function MilestoneRow({
  milestone,
  today,
  onOpen,
  onToggle,
}: {
  milestone: Milestone;
  today: string;
  onOpen: () => void;
  onToggle: () => void;
}) {
  const overdue = !milestone.done && dayDiff(today, milestone.date) > 0;
  return (
    <div className="flex items-start gap-2.5 border-b border-rule/50 px-4 py-3 last:border-b-0">
      <button
        type="button"
        onClick={onToggle}
        aria-label={milestone.done ? "Mark not reached" : "Mark reached"}
        className={clsx(
          "mt-[1px] flex size-[20px] shrink-0 items-center justify-center rounded-[2px] border",
          milestone.done ? "border-ink bg-ink text-sheet" : "border-ink/25 bg-sheet",
        )}
      >
        {milestone.done ? <Check size={13} strokeWidth={3} /> : null}
      </button>
      <button type="button" onClick={onOpen} className="min-w-0 flex-1 text-left">
        <span
          className={clsx(
            "block text-[17px] leading-[1.35]",
            milestone.done && "done-strike text-muted",
          )}
        >
          {milestone.title}
        </span>
        <span
          className="mt-1 block font-mono text-[12.5px]"
          style={{ color: overdue ? "#B0422A" : undefined }}
        >
          {formatShort(milestone.date)}
          {overdue ? " · passed" : ""}
        </span>
      </button>
      <ChevronRight size={16} className="mt-1 shrink-0 text-muted/40" />
    </div>
  );
}

function FixedRow({ fixed, onOpen }: { fixed: FixedDate; onOpen: () => void }) {
  return (
    <button
      type="button"
      onClick={onOpen}
      className="flex w-full items-start gap-2.5 border-b border-rule/50 px-4 py-3 text-left last:border-b-0"
    >
      <Diamond size={10} className="mt-[5px] shrink-0 text-muted" />
      <span className="min-w-0 flex-1">
        <span className="block text-[17px] leading-[1.35]">{fixed.title}</span>
        <span className="mt-1 block font-mono text-[12.5px] text-muted">
          {FIXED_LABEL[fixed.kind]} · {formatRange(fixed.start, fixed.end)}
        </span>
      </span>
      <ChevronRight size={16} className="mt-1 shrink-0 text-muted/40" />
    </button>
  );
}

function NowView({
  doc,
  entries,
  openAction,
  toggleAction,
  openMilestone,
  toggleMilestone,
  openFixed,
}: {
  doc: ReturnType<typeof usePlan.getState>["doc"];
  entries: Entry[];
  openAction: (entry: Entry) => void;
  toggleAction: (entry: Entry) => void;
  openMilestone: (milestone: Milestone) => void;
  toggleMilestone: (milestone: Milestone) => void;
  openFixed: (fixed: FixedDate) => void;
}) {
  const today = todayIso();
  const sorted = [...entries].sort(
    (a, b) => a.action.start.localeCompare(b.action.start) || a.action.title.localeCompare(b.action.title),
  );
  const open = sorted.filter((entry) => entry.action.status !== "implemented");
  const next = open.slice(0, 3);
  const nextIds = new Set(next.map((entry) => entry.action.id));
  const soon = open
    .filter(
      (entry) =>
        !nextIds.has(entry.action.id) &&
        entry.action.start <= addDays(today, 60) &&
        entry.action.end >= today,
    )
    .slice(0, 4);
  const done = entries.filter((entry) => entry.action.status === "implemented").length;
  const milestones = [...doc.milestones]
    .filter((milestone) => !milestone.done)
    .sort((a, b) => a.date.localeCompare(b.date))
    .slice(0, 3);
  const fixed = [...doc.fixed]
    .filter((item) => item.end >= today)
    .sort((a, b) => a.start.localeCompare(b.start))
    .slice(0, 3);

  const now = new Date();
  const dateLabel = `${String(now.getDate()).padStart(2, "0")}-${
    monthNames()[now.getMonth()]
  }-${String(now.getFullYear()).slice(-2)}`;

  return (
    <div className="pb-6">
      <div className="px-4 pt-5">
        <p className="font-mono text-[12.5px] text-muted">{dateLabel} · {doc.year} plan</p>
        <h1 className="mt-1 text-[36px] font-semibold leading-none tracking-[-0.035em]">Now</h1>
        <p className="mt-2 font-mono text-[13px] text-muted">
          {entries.length} initiatives · {done} done · {doc.objectives.length} objectives
        </p>
      </div>

      <Section title="Next up" meta={`${next.length} of ${open.length}`}>
        {next.length === 0 ? (
          <p className="px-4 py-4 text-[14px] text-muted">Nothing open. The plan is clear.</p>
        ) : (
          next.map((entry) => (
            <ActionRow
              key={entry.action.id}
              entry={entry}
              today={today}
              color={objectivePalette(doc, entry.objective).base}
              onOpen={() => openAction(entry)}
              onToggle={() => toggleAction(entry)}
            />
          ))
        )}
      </Section>

      {soon.length > 0 ? (
        <Section title="Also coming">
          {soon.map((entry) => (
            <ActionRow
              key={entry.action.id}
              entry={entry}
              today={today}
              color={objectivePalette(doc, entry.objective).base}
              onOpen={() => openAction(entry)}
              onToggle={() => toggleAction(entry)}
            />
          ))}
        </Section>
      ) : null}

      <Section title="Milestones" meta={`${milestones.length} open`}>
        {milestones.length === 0 ? (
          <p className="px-4 py-4 text-[14px] text-muted">No open milestones.</p>
        ) : (
          milestones.map((milestone) => (
            <MilestoneRow
              key={milestone.id}
              milestone={milestone}
              today={today}
              onOpen={() => openMilestone(milestone)}
              onToggle={() => toggleMilestone(milestone)}
            />
          ))
        )}
      </Section>

      {fixed.length > 0 ? (
        <Section title="Fixed dates">
          {fixed.map((item) => (
            <FixedRow key={item.id} fixed={item} onOpen={() => openFixed(item)} />
          ))}
        </Section>
      ) : null}
    </div>
  );
}

type TreeMenuTarget =
  | { kind: "company"; title: string; companyId: string }
  | { kind: "objective"; title: string; objectiveId: string }
  | { kind: "kr"; title: string; objectiveId: string; krId: string }
  | { kind: "action"; title: string; entry: Entry };

type TreeMenuAction = {
  label: string;
  hint: string;
  Icon: typeof Plus;
  run: () => void;
};

function TreeView({
  doc,
  entries,
  openAction,
  toggleAction,
  onAddCompany,
  onEditObjective,
  onAddObjective,
  onEditKeyResult,
  onAddKeyResult,
  onAddAction,
}: {
  doc: ReturnType<typeof usePlan.getState>["doc"];
  entries: Entry[];
  openAction: (entry: Entry) => void;
  toggleAction: (entry: Entry) => void;
  onAddCompany: () => void;
  onEditObjective: (objectiveId: string) => void;
  onAddObjective: (companyId: string) => void;
  onEditKeyResult: (objectiveId: string, krId: string) => void;
  onAddKeyResult: (objectiveId: string) => void;
  onAddAction: (objectiveId: string, krId: string) => void;
}) {
  const role = usePlan((state) => state.role);
  const activeDepartment = usePlan((state) => state.activeDepartment);
  const update = usePlan((state) => state.update);
  const isAdmin = role?.kind === "admin";
  const isCeo = role?.kind === "ceo";
  const canManageCompany = isAdmin || isCeo;
  const today = todayIso();
  const [filter, setFilter] = useState<Filter>("all");
  const [query, setQuery] = useState("");
  const [collapsed, setCollapsed] = useState<string[]>(() =>
    doc.objectives.map((objective) => `team:${objective.id}`),
  );
  const departmentRef = useRef(activeDepartment);
  const [menu, setMenu] = useState<TreeMenuTarget | null>(null);
  const [companyPicker, setCompanyPicker] = useState(false);
  const [showUpdates, setShowUpdates] = useState(false);
  const [updateQuarters, setUpdateQuarters] =
    useState<QuarterKey[]>(storedQuarterSelection);

  useEffect(() => {
    saveQuarterSelection(updateQuarters);
  }, [updateQuarters]);

  useEffect(() => {
    if (departmentRef.current === activeDepartment) return;
    departmentRef.current = activeDepartment;
    // A department opens with its objectives closed and every company open.
    setCollapsed(doc.objectives.map((objective) => `team:${objective.id}`));
  }, [activeDepartment, doc.objectives]);

  const toggleUpdateQuarter = (key: QuarterKey) => {
    setUpdateQuarters((keys) => toggleQuarterSelection(keys, key));
  };
  const department = findDepartment(doc, activeDepartment ?? undefined);
  const needle = query.trim().toLowerCase();
  const filtering = filter !== "all" || Boolean(needle);
  const companies = doc.companyObjectives ?? [];
  const availableCompanies = companies.filter(
    (company) =>
      !(department?.companyIds ?? []).includes(company.id) &&
      !doc.objectives.some((objective) => objective.companyId === company.id),
  );
  const treeEntries = entries.filter((entry) => entry.objective);

  const matchesFilter = (entry: Entry) => {
    if (filter === "open" && entry.action.status === "implemented") return false;
    if (filter === "done" && entry.action.status !== "implemented") return false;
    return true;
  };

  const visible = treeEntries.filter((entry) => {
    if (!matchesFilter(entry)) return false;
    if (!needle) return true;
    const company = companies.find((item) => item.id === entry.objective?.companyId);
    const haystack = `${entry.action.title} ${entry.objective?.title ?? ""} ${
      entry.kr?.title ?? ""
    } ${company?.title ?? ""}`;
    return haystack.toLowerCase().includes(needle);
  });

  const toggleSection = (key: string) =>
    setCollapsed((keys) =>
      keys.includes(key) ? keys.filter((item) => item !== key) : [...keys, key],
    );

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

  const menuActions = (target: TreeMenuTarget): TreeMenuAction[] => {
    if (target.kind === "company") {
      return [
        {
          label: "Add department objective",
          hint: "A new objective under this company",
          Icon: Plus,
          run: () => onAddObjective(target.companyId),
        },
      ];
    }
    if (target.kind === "objective") {
      return [
        {
          label: "Add key result",
          hint: "A measurable outcome for this objective",
          Icon: Plus,
          run: () => onAddKeyResult(target.objectiveId),
        },
        {
          label: "Edit department objective",
          hint: "Title, department and company",
          Icon: Pencil,
          run: () => onEditObjective(target.objectiveId),
        },
      ];
    }
    if (target.kind === "kr") {
      return [
        {
          label: "Add key initiative",
          hint: "Work that moves this key result",
          Icon: Plus,
          run: () => onAddAction(target.objectiveId, target.krId),
        },
        {
          label: "Edit key result",
          hint: "Title and due date",
          Icon: Pencil,
          run: () => onEditKeyResult(target.objectiveId, target.krId),
        },
      ];
    }
    return [
      {
        label: "Edit key initiative",
        hint: "Status, dates and notes",
        Icon: Pencil,
        run: () => openAction(target.entry),
      },
    ];
  };

  const groups = getCompanyGroups(doc, {
    hideEmpty: Boolean(activeDepartment),
    keep: department?.companyIds,
  })
    .map((group) => ({
      company: group.company,
      teams: group.objectives
        .map((objective) => ({
          objective,
          krs: objective.keyResults
            .map((kr) => ({
              kr,
              actions: visible.filter((entry) => entry.kr?.id === kr.id),
            }))
            .filter(({ actions }) => !filtering || actions.length > 0),
        }))
        .filter(({ krs }) => !filtering || krs.length > 0),
    }))
    .filter(({ teams }) => !filtering || teams.length > 0);

  return (
    <div className="pb-8">
      <div className="px-4 pt-5">
        <h1 className="text-[36px] font-semibold leading-none tracking-[-0.035em]">OKRs</h1>
        <p className="mt-2 font-mono text-[13px] text-muted">
          {companies.length} company · {doc.objectives.length} department ·{" "}
          {treeEntries.length} initiatives
        </p>
      </div>

      <div className="sticky top-0 z-10 mt-4 border-y border-rule bg-paper/95 px-4 py-2.5 backdrop-blur">
        <div className="flex gap-1.5">
          <label className="relative min-w-0 flex-1">
            <Search
              size={15}
              className="pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 text-muted"
            />
            <input
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="Find anything"
              className="h-10 w-full rounded-[2px] border border-rule bg-sheet pl-9 pr-2 text-[14px] placeholder:text-muted/60 focus:border-ink/30 focus:outline-none"
            />
            {query ? (
              <button
                type="button"
                aria-label="Clear search"
                onClick={() => setQuery("")}
                className="absolute right-1.5 top-1/2 -translate-y-1/2 p-1 text-muted"
              >
                <X size={14} />
              </button>
            ) : null}
          </label>
          <div className="flex h-10 shrink-0 rounded-[2px] border border-rule bg-sheet p-[2px]">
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
                  "h-full rounded-[1px] px-2.5 text-[12px]",
                  filter === value ? "bg-ink text-sheet" : "text-muted",
                )}
              >
                {label}
              </button>
            ))}
          </div>
        </div>

        <div className="mt-2 flex items-center gap-2">
          <button
            type="button"
            onClick={() => setShowUpdates((value) => !value)}
            aria-pressed={showUpdates}
            className={clsx(
              "h-8 rounded-[2px] border px-2.5 text-[11.5px]",
              showUpdates
                ? "border-ink bg-ink text-sheet"
                : "border-rule bg-sheet text-muted",
            )}
          >
            Updates
          </button>
          {showUpdates ? (
            <div className="flex h-8 rounded-[2px] border border-rule bg-sheet p-[2px]">
              {QUARTER_KEYS.map((key) => (
                <button
                  key={key}
                  type="button"
                  onClick={() => toggleUpdateQuarter(key)}
                  aria-pressed={updateQuarters.includes(key)}
                  className={clsx(
                    "h-full rounded-[1px] px-2 font-mono text-[10.5px]",
                    updateQuarters.includes(key) ? "bg-ink text-sheet" : "text-muted",
                  )}
                >
                  Q{key}
                </button>
              ))}
            </div>
          ) : null}
        </div>
      </div>

      {groups.length === 0 ? (
        <div className="px-4 py-14 text-center">
          <p className="text-[14px] text-muted">Nothing matches.</p>
          <button
            type="button"
            onClick={() => {
              setQuery("");
              setFilter("all");
            }}
            className="mt-2 text-[13px] font-medium underline decoration-rule underline-offset-4"
          >
            Clear filters
          </button>
        </div>
      ) : (
        groups.map(({ company, teams }) => {
          const companyKey = `company:${company.id}`;
          const companyPalette = COMPANY_COLORS[company.color];
          const companyExpanded = !collapsed.includes(companyKey);
          const editableCompany = company.id !== "unassigned";
          return (
            <section
              key={company.id}
              className="mt-6 border-l-[6px]"
              style={{ borderColor: companyPalette.base }}
            >
              <div
                className="flex items-center gap-1"
                style={{ backgroundColor: companyPalette.soft }}
              >
                <button
                  type="button"
                  aria-expanded={companyExpanded}
                  onClick={() => toggleSection(companyKey)}
                  className="flex min-w-0 flex-1 items-center gap-2 px-4 py-2.5 text-left"
                >
                  <span className="shrink-0" style={{ color: companyPalette.deep }}>
                    {companyExpanded ? <ChevronDown size={18} /> : <ChevronRight size={18} />}
                  </span>
                  <div className="min-w-0 flex-1">
                    <div
                      className="font-mono text-[10px] font-medium"
                      style={{ color: companyPalette.deep }}
                    >
                      company objective
                    </div>
                    <h2
                      className="mt-0.5 text-[19px] font-semibold leading-tight"
                      style={{ color: companyPalette.deep }}
                    >
                      {company.title}
                    </h2>
                  </div>
                </button>
                {editableCompany && canManageCompany ? (
                  <button
                    type="button"
                    onClick={() =>
                      setMenu({ kind: "company", companyId: company.id, title: company.title })
                    }
                    aria-label={`Actions for ${company.title}`}
                    className="mr-2 shrink-0 p-1.5 text-muted active:text-ink"
                  >
                    <EllipsisVertical size={16} />
                  </button>
                ) : null}
              </div>

              {companyExpanded
                ? teams.map(({ objective, krs }) => {
                    const teamKey = `team:${objective.id}`;
                    const teamExpanded = !collapsed.includes(teamKey);
                    const progress = objectiveProgress(objective);
                    return (
                      <div key={objective.id}>
                        <div className="flex items-center gap-1">
                          <button
                            type="button"
                            aria-expanded={teamExpanded}
                            onClick={() => toggleSection(teamKey)}
                            className="flex min-w-0 flex-1 items-center gap-2 px-4 py-2.5 text-left"
                          >
                            <span className="shrink-0 text-muted">
                              {teamExpanded ? <ChevronDown size={17} /> : <ChevronRight size={17} />}
                            </span>
                            <div className="min-w-0 flex-1">
                              <div className="font-mono text-[10px] text-muted">
                                department objective
                                {!activeDepartment && departmentOf(doc, objective)
                                  ? ` · ${departmentOf(doc, objective)?.name}`
                                  : ""}
                              </div>
                              <h3 className="mt-0.5 text-[19px] font-semibold leading-tight tracking-[-0.02em]">
                                {objective.title || "Untitled objective"}
                              </h3>
                            </div>
                            <span className="shrink-0 font-mono text-[11px] text-muted">
                              {Math.round(progress)}%
                            </span>
                          </button>
                          {canEditDepartment(role, objective.departmentId) ? (
                            <button
                              type="button"
                              onClick={() =>
                                setMenu({
                                  kind: "objective",
                                  objectiveId: objective.id,
                                  title: objective.title || "Untitled objective",
                                })
                              }
                              aria-label={`Actions for ${objective.title || "untitled objective"}`}
                              className="mr-2 shrink-0 p-1.5 text-muted active:text-ink"
                            >
                              <EllipsisVertical size={16} />
                            </button>
                          ) : null}
                        </div>

                        {showUpdates ? (
                          <div className="space-y-4 border-t border-rule/40 px-4 py-3 pl-9">
                            {updateQuarters.map((quarter) => {
                              const rows = compileQuarter(objective, quarter);
                              return (
                                <div key={quarter}>
                                  <p className="font-mono text-[9px] uppercase tracking-[0.04em] text-muted">
                                    Q{quarter} updates
                                  </p>
                                  {rows.length === 0 ? (
                                    <p className="mt-1 text-[12px] text-muted">
                                      No Q{quarter} update from this department.
                                    </p>
                                  ) : (
                                    <div className="mt-1.5 space-y-2.5 border-l-2 border-rule pl-3">
                                      {rows.map((row, index) => (
                                        <div key={`${row.label}-${index}`}>
                                          <p className="font-mono text-[9px] uppercase tracking-[0.04em] text-muted">
                                            {row.label}
                                          </p>
                                          <p className="mt-0.5 whitespace-pre-wrap text-[12.5px] leading-relaxed">
                                            {row.text}
                                          </p>
                                        </div>
                                      ))}
                                    </div>
                                  )}
                                </div>
                              );
                            })}
                          </div>
                        ) : null}

                        {teamExpanded ? (
                          <>
                            {krs.map(({ kr, actions }) => {
                              const krKey = `kr:${kr.id}`;
                              const krExpanded = !collapsed.includes(krKey);
                              const counts = krCounts(kr);
                              return (
                                <div key={kr.id}>
                                  <div className="flex items-center gap-1 border-t border-rule/60">
                                    <button
                                      type="button"
                                      aria-expanded={krExpanded}
                                      onClick={() => toggleSection(krKey)}
                                      className="flex min-w-0 flex-1 items-center gap-2 px-4 py-2.5 text-left"
                                    >
                                      <span className="shrink-0 text-muted">
                                        {krExpanded ? (
                                          <ChevronDown size={16} />
                                        ) : (
                                          <ChevronRight size={16} />
                                        )}
                                      </span>
                                      <div className="min-w-0 flex-1">
                                        <div className="font-mono text-[10px] text-muted">
                                          key result
                                        </div>
                                        <div className="text-[15px] font-semibold leading-snug">
                                          {kr.title || "Untitled key result"}
                                        </div>
                                        {kr.metric ? (
                                          <div className="mt-0.5 font-mono text-[10px] text-muted">
                                            {kr.metric.start} → {kr.metric.current} →{" "}
                                            {kr.metric.target}
                                            {kr.metric.unit ? ` ${kr.metric.unit}` : ""}
                                          </div>
                                        ) : null}
                                      </div>
                                      {kr.health ? (
                                        <span
                                          className="shrink-0 rounded-[2px] px-1.5 py-0.5 font-mono text-[9px] uppercase tracking-[0.04em]"
                                          style={{
                                            backgroundColor: KR_HEALTH[kr.health].soft,
                                            color: KR_HEALTH[kr.health].color,
                                          }}
                                        >
                                          {KR_HEALTH[kr.health].label}
                                        </span>
                                      ) : null}
                                      <span className="shrink-0 font-mono text-[11px] text-muted">
                                        {counts.done}/{counts.total}
                                      </span>
                                    </button>
                                    {canEditDepartment(role, objective.departmentId) ? (
                                      <button
                                        type="button"
                                        onClick={() =>
                                          setMenu({
                                            kind: "kr",
                                            objectiveId: objective.id,
                                            krId: kr.id,
                                            title: kr.title || "Untitled key result",
                                          })
                                        }
                                        aria-label={`Actions for ${kr.title || "untitled key result"}`}
                                        className="mr-1.5 shrink-0 p-1.5 text-muted active:text-ink"
                                      >
                                        <EllipsisVertical size={15} />
                                      </button>
                                    ) : null}
                                  </div>
                                  {krExpanded ? (
                                    <>
                                      {actions.map((entry) => (
                                        <ActionRow
                                          key={entry.action.id}
                                          entry={entry}
                                          today={today}
                                          grouped
                                          showContext={false}
                                          color={companyPalette.base}
                                          onOpen={() => openAction(entry)}
                                          onToggle={() => toggleAction(entry)}
                                          onMenu={
                                            canEditDepartment(role, objective.departmentId)
                                              ? () =>
                                                  setMenu({
                                                    kind: "action",
                                                    entry,
                                                    title:
                                                      entry.action.title || "Untitled initiative",
                                                  })
                                              : undefined
                                          }
                                        />
                                      ))}
                                      {actions.length === 0 ? (
                                        <p className="px-4 py-2 text-[13px] text-muted">
                                          No key initiatives.
                                        </p>
                                      ) : null}
                                    </>
                                  ) : null}
                                </div>
                              );
                            })}
                          </>
                        ) : null}
                      </div>
                    );
                  })
                : null}
            </section>
          );
        })
      )}

      {activeDepartment && canEditDepartment(role, activeDepartment) ? (
        <button
          type="button"
          onClick={() => setCompanyPicker(true)}
          className="mx-4 mt-8 flex w-[calc(100%-2rem)] items-center gap-1.5 border-t border-dashed border-rule pt-3 pb-1 text-[12.5px] text-muted active:text-ink"
        >
          <Plus size={13} /> Add company objective
        </button>
      ) : null}

      {isCeo && !activeDepartment ? (
        <button
          type="button"
          onClick={onAddCompany}
          className="mx-4 mt-8 flex w-[calc(100%-2rem)] items-center gap-1.5 border-t border-rule pt-3 pb-1 text-[12.5px] text-muted active:text-ink"
        >
          <Plus size={13} /> New company objective
        </button>
      ) : null}

      {companyPicker ? (
        <div
          className="fixed inset-0 z-50 flex flex-col justify-end bg-ink/25"
          onClick={() => setCompanyPicker(false)}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-label="Add company objective"
            className="max-h-[85%] overflow-y-auto rounded-t-[10px] border-t border-rule bg-sheet px-4 pb-[max(1rem,env(safe-area-inset-bottom))] pt-2.5"
            onClick={(event) => event.stopPropagation()}
          >
            <div className="mx-auto h-1 w-9 rounded-full bg-rule" />
            <p className="mt-4 text-[13px] font-medium text-muted">Add company objective</p>
            <p className="mt-1 text-[12px] leading-relaxed text-muted">
              Choose from the objectives the CEO has set. Department objectives are added
              afterwards.
            </p>
            <div className="mt-3 divide-y divide-rule/60">
              {availableCompanies.length === 0 ? (
                <p className="py-3 text-[13px] text-muted">
                  Every company objective is already in this department.
                </p>
              ) : (
                availableCompanies.map((company) => (
                    <button
                      key={company.id}
                      type="button"
                      onClick={() => addCompanyToDepartment(company.id)}
                      className="flex w-full items-center gap-3 py-3.5 text-left"
                    >
                      <span
                        className="size-3 shrink-0 rounded-[2px]"
                        style={{ backgroundColor: COMPANY_COLORS[company.color].base }}
                      />
                      <span className="min-w-0 flex-1 text-[15px] font-medium">
                        {company.title}
                      </span>
                    </button>
                  ))
              )}
            </div>
            <button
              type="button"
              onClick={() => setCompanyPicker(false)}
              className="mt-2 h-10 w-full rounded-[2px] border border-rule text-[14px] text-muted"
            >
              Cancel
            </button>
          </div>
        </div>
      ) : null}

      {menu ? (
        <div
          className="fixed inset-0 z-50 flex flex-col justify-end bg-ink/25"
          onClick={() => setMenu(null)}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-label="Item actions"
            className="rounded-t-[10px] border-t border-rule bg-sheet px-4 pb-[max(1rem,env(safe-area-inset-bottom))] pt-2.5"
            onClick={(event) => event.stopPropagation()}
          >
            <div className="mx-auto h-1 w-9 rounded-full bg-rule" />
            <p className="mt-4 truncate text-[16px] font-medium">{menu.title}</p>
            <div className="mt-3 divide-y divide-rule/60">
              {menuActions(menu).map(({ label, hint, Icon, run }) => (
                <button
                  key={label}
                  type="button"
                  onClick={() => {
                    setMenu(null);
                    run();
                  }}
                  className="flex w-full items-center gap-3 py-3.5 text-left"
                >
                  <Icon size={16} className="shrink-0 text-muted" />
                  <span className="min-w-0 flex-1">
                    <span className="block text-[16px] font-medium">{label}</span>
                    <span className="block text-[12.5px] text-muted">{hint}</span>
                  </span>
                </button>
              ))}
            </div>
            <button
              type="button"
              onClick={() => setMenu(null)}
              className="mt-2 h-10 w-full rounded-[2px] border border-rule text-[14px] text-muted"
            >
              Cancel
            </button>
          </div>
        </div>
      ) : null}
    </div>
  );
}

function DatesView({
  doc,
  openMilestone,
  toggleMilestone,
  openFixed,
  onAdd,
}: {
  doc: ReturnType<typeof usePlan.getState>["doc"];
  openMilestone: (milestone: Milestone) => void;
  toggleMilestone: (milestone: Milestone) => void;
  openFixed: (fixed: FixedDate) => void;
  onAdd: (kind: AddKind) => void;
}) {
  const role = usePlan((state) => state.role);
  const canAdd = role?.kind === "admin";
  const today = todayIso();
  const milestones = [...doc.milestones].sort((a, b) => a.date.localeCompare(b.date));
  const fixed = [...doc.fixed].sort((a, b) => a.start.localeCompare(b.start));
  const done = milestones.filter((milestone) => milestone.done).length;

  return (
    <div className="pb-8">
      <div className="px-4 pt-5">
        <h1 className="text-[36px] font-semibold leading-none tracking-[-0.035em]">Dates</h1>
        <p className="mt-2 font-mono text-[13px] text-muted">
          {milestones.length} milestones · {fixed.length} fixed dates
        </p>
      </div>

      <Section
        title="Milestones"
        meta={`${done} done`}
        action={
          canAdd ? (
            <button
              type="button"
              onClick={() => onAdd("milestone")}
              aria-label="Add milestone"
              className="p-1 text-muted active:text-ink"
            >
              <Plus size={15} />
            </button>
          ) : undefined
        }
      >
        {milestones.length === 0 ? (
          <p className="px-4 py-4 text-[14px] text-muted">No milestones yet.</p>
        ) : (
          milestones.map((milestone) => (
            <MilestoneRow
              key={milestone.id}
              milestone={milestone}
              today={today}
              onOpen={() => openMilestone(milestone)}
              onToggle={() => toggleMilestone(milestone)}
            />
          ))
        )}
      </Section>

      <Section
        title="Fixed dates"
        meta={`${fixed.length}`}
        action={
          canAdd ? (
            <button
              type="button"
              onClick={() => onAdd("fixed")}
              aria-label="Add fixed date"
              className="p-1 text-muted active:text-ink"
            >
              <Plus size={15} />
            </button>
          ) : undefined
        }
      >
        {fixed.length === 0 ? (
          <p className="px-4 py-4 text-[14px] text-muted">No fixed dates yet.</p>
        ) : (
          fixed.map((item) => (
            <FixedRow key={item.id} fixed={item} onOpen={() => openFixed(item)} />
          ))
        )}
      </Section>
    </div>
  );
}

function CompanyEditSheet({
  companyId,
  doc,
  onClose,
}: {
  companyId: string;
  doc: ReturnType<typeof usePlan.getState>["doc"];
  onClose: () => void;
}) {
  const update = usePlan((state) => state.update);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const company = (doc.companyObjectives ?? []).find((item) => item.id === companyId);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [onClose]);

  useEffect(() => {
    if (!confirmDelete) return;
    const timer = window.setTimeout(() => setConfirmDelete(false), 4000);
    return () => window.clearTimeout(timer);
  }, [confirmDelete]);

  if (!company) return null;

  const teamCount = doc.objectives.filter(
    (objective) => objective.companyId === company.id,
  ).length;

  const field =
    "w-full rounded-[2px] border border-rule bg-sheet px-3 py-2.5 text-[17px] leading-snug text-ink placeholder:text-muted/40 focus:border-ink/40 focus:outline-none";

  return (
    <div
      className="fixed inset-0 z-50 flex flex-col justify-end bg-ink/25"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Edit company objective"
        className="max-h-[92%] overflow-y-auto rounded-t-[10px] border-t border-rule bg-sheet px-4 pb-[max(1rem,env(safe-area-inset-bottom))] pt-2.5"
        onClick={(event) => event.stopPropagation()}
      >
        <div className="mx-auto h-1 w-9 rounded-full bg-rule" />

        <div className="mt-4 flex items-start justify-between gap-3">
          <div>
            <p className="text-[13px] font-medium text-muted">Edit company objective</p>
            <p className="mt-1 font-mono text-[12.5px] text-muted/80">
              {teamCount} department {teamCount === 1 ? "objective" : "objectives"}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close editor"
            className="flex size-9 shrink-0 items-center justify-center rounded-[2px] border border-rule text-muted"
          >
            <X size={16} />
          </button>
        </div>

        <label className="mt-5 block">
          <span className="mb-1.5 block text-[12.5px] font-medium text-muted">Title</span>
          <AutoTextarea
            autoFocus
            minRows={1}
            value={company.title}
            onChange={(event) =>
              update((draft) => {
                const item = (draft.companyObjectives ?? []).find(
                  (entry) => entry.id === company.id,
                );
                if (item) item.title = event.target.value;
              })
            }
            className={field}
          />
        </label>

        <div className="mt-4">
          <span className="mb-1.5 block text-[12.5px] font-medium text-muted">
            Colour band
          </span>
          <div className="flex items-center gap-2.5">
            {COMPANY_COLOR_ORDER.map((key) => (
              <button
                key={key}
                type="button"
                aria-label={COMPANY_COLORS[key].label}
                aria-pressed={company.color === key}
                onClick={() =>
                  update((draft) => {
                    const item = (draft.companyObjectives ?? []).find(
                      (entry) => entry.id === company.id,
                    );
                    if (item) item.color = key;
                  })
                }
                className="size-9 rounded-[3px] border-2"
                style={{
                  backgroundColor: COMPANY_COLORS[key].base,
                  borderColor: company.color === key ? "#15181A" : "transparent",
                }}
              />
            ))}
          </div>
        </div>

        <button
          type="button"
          onClick={onClose}
          className="mt-6 h-12 w-full rounded-[2px] bg-ink text-[15px] font-medium text-sheet"
        >
          Done
        </button>
        <p className="mt-2.5 text-center font-mono text-[11.5px] text-muted/70">
          Changes save automatically.
        </p>

        <div className="mt-5 border-t border-rule pt-4">
          <p className="text-[12px] leading-relaxed text-muted">
            Deleting this company objective leaves its {teamCount} department{" "}
            {teamCount === 1 ? "objective" : "objectives"} unassigned.
          </p>
          <button
            type="button"
            onClick={() => {
              if (!confirmDelete) {
                setConfirmDelete(true);
                return;
              }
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
            className={clsx(
              "mt-2.5 h-11 w-full rounded-[2px] border text-[14px] transition-colors",
              confirmDelete
                ? "border-accent bg-accent-soft text-accent"
                : "border-rule text-muted",
            )}
          >
            {confirmDelete ? "Tap again to delete" : "Delete company objective"}
          </button>
        </div>
      </div>
    </div>
  );
}

function EditSheet({
  target,
  doc,
  onClose,
}: {
  target: ObjectiveEditTarget;
  doc: ReturnType<typeof usePlan.getState>["doc"];
  onClose: () => void;
}) {
  const update = usePlan((state) => state.update);
  const role = usePlan((state) => state.role);
  const activeDepartment = usePlan((state) => state.activeDepartment);
  const inDepartment = Boolean(activeDepartment);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const objective = doc.objectives.find((item) => item.id === target.objectiveId);
  const kr =
    target.type === "keyResult"
      ? objective?.keyResults.find((item) => item.id === target.krId)
      : undefined;
  const [metricStart, setMetricStart] = useState(
    kr?.metric ? String(kr.metric.start) : "",
  );
  const [metricCurrent, setMetricCurrent] = useState(
    kr?.metric ? String(kr.metric.current) : "",
  );
  const [metricTarget, setMetricTarget] = useState(
    kr?.metric ? String(kr.metric.target) : "",
  );
  const [metricUnit, setMetricUnit] = useState(kr?.metric?.unit ?? "");

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [onClose]);

  useEffect(() => {
    if (!confirmDelete) return;
    const timer = window.setTimeout(() => setConfirmDelete(false), 4000);
    return () => window.clearTimeout(timer);
  }, [confirmDelete]);

  if (!objective || (target.type === "keyResult" && !kr)) return null;

  const objectiveActionCount = objective.keyResults.reduce(
    (sum, item) => sum + item.actions.length,
    0,
  );
  const readOnly = !canEditDepartment(role, objective.departmentId);

  const patchObjective = (mutate: (item: Objective) => void) =>
    update((draft) => {
      const item = draft.objectives.find((entry) => entry.id === objective.id);
      if (item) mutate(item);
    });

  const patchKr = (mutate: (item: KeyResult) => void) =>
    update((draft) => {
      const item = draft.objectives
        .find((entry) => entry.id === objective.id)
        ?.keyResults.find((entry) => entry.id === kr?.id);
      if (item) mutate(item);
    });

  const patchMetric = () => {
    if (!kr) return;
    const hasMetric =
      metricStart !== "" && metricCurrent !== "" && metricTarget !== "";
    patchKr((item) => {
      if (hasMetric) {
        item.metric = {
          start: Number(metricStart),
          current: Number(metricCurrent),
          target: Number(metricTarget),
          unit: metricUnit.trim() || undefined,
        };
      } else {
        delete item.metric;
      }
    });
  };

  const fieldLabel = "mb-1.5 block text-[12.5px] font-medium text-muted";
  const field =
    "w-full rounded-[2px] border border-rule bg-sheet px-3 py-2.5 text-[17px] leading-snug text-ink placeholder:text-muted/40 focus:border-ink/40 focus:outline-none";

  return (
    <div
      className="fixed inset-0 z-50 flex flex-col justify-end bg-ink/25"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label={target.type === "objective" ? "Edit objective" : "Edit key result"}
        className="max-h-[92%] overflow-y-auto rounded-t-[10px] border-t border-rule bg-sheet px-4 pb-[max(1rem,env(safe-area-inset-bottom))] pt-2.5"
        onClick={(event) => event.stopPropagation()}
      >
        <div className="mx-auto h-1 w-9 rounded-full bg-rule" />

        <div className="mt-4 flex items-start justify-between gap-3">
          <div>
            <p className="text-[13px] font-medium text-muted">
              {target.type === "objective" ? "Edit objective" : "Edit key result"}
            </p>
            <p className="mt-1 font-mono text-[12.5px] text-muted/80">{objective.title}</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close editor"
            className="flex size-9 shrink-0 items-center justify-center rounded-[2px] border border-rule text-muted"
          >
            <X size={16} />
          </button>
        </div>

        {readOnly ? (
          <p className="mt-3 border border-rule bg-paper px-3 py-2 text-[12px] leading-relaxed text-muted">
            View only.{" "}
            {departmentOf(doc, objective)?.name ?? "Another department"} owns this
            objective.
          </p>
        ) : null}

        <fieldset disabled={readOnly} className="min-w-0">
        {target.type === "objective" ? (
          <>
            {!inDepartment ? (
              <label className="mt-5 block">
                <span className={fieldLabel}>Company objective</span>
                <select
                  value={objective.companyId ?? ""}
                  onChange={(event) =>
                    patchObjective((item) => {
                      item.companyId = event.target.value || undefined;
                    })
                  }
                  className={`${field} h-12`}
                >
                  {role?.kind === "admin" ? <option value="">Unassigned</option> : null}
                  {(doc.companyObjectives ?? []).map((company) => (
                    <option key={company.id} value={company.id}>
                      {company.title}
                    </option>
                  ))}
                </select>
                <span className="mt-1 block text-[11px] text-muted">
                  Chosen from the company objectives the CEO has set.
                </span>
              </label>
            ) : null}

            <label className="mt-4 block">
              <span className={fieldLabel}>Department objective</span>
              <AutoTextarea
                autoFocus
                minRows={1}
                value={objective.title}
                onChange={(event) =>
                  patchObjective((item) => {
                    item.title = event.target.value;
                  })
                }
                className={field}
              />
              <span className="mt-1 block text-[11px] text-muted">
                Written by this department.
              </span>
            </label>

            {role?.kind === "admin" && !inDepartment ? (
              <label className="mt-4 block">
                <span className={fieldLabel}>Owner department</span>
                <select
                  value={objective.departmentId ?? ""}
                  onChange={(event) =>
                    patchObjective((item) => {
                      item.departmentId = event.target.value || undefined;
                    })
                  }
                  className={`${field} h-12`}
                >
                  <option value="">Unassigned</option>
                  {(doc.departments ?? []).map((department) => (
                    <option key={department.id} value={department.id}>
                      {department.name}
                    </option>
                  ))}
                </select>
              </label>
            ) : null}

            <div className="mt-4">
              <QuarterlyEditor
                value={objective.updates}
                onChange={(next) =>
                  patchObjective((item) => {
                    item.updates = next;
                  })
                }
              />
            </div>

          </>
        ) : (
          <>
            <label className="mt-5 block">
              <span className={fieldLabel}>Title</span>
              <AutoTextarea
                autoFocus
                minRows={1}
                value={kr?.title ?? ""}
                onChange={(event) =>
                  patchKr((item) => {
                    item.title = event.target.value;
                  })
                }
                className={field}
              />
            </label>

            <div className="mt-4 flex gap-2">
              <label className="block flex-1">
                <span className={fieldLabel}>Due</span>
                <input
                  type="date"
                  value={kr?.due ?? ""}
                  onChange={(event) =>
                    patchKr((item) => {
                      item.due = event.target.value;
                    })
                  }
                  className={`${field} h-12`}
                />
              </label>
              <label className="block flex-1">
                <span className={fieldLabel}>Health</span>
                <select
                  value={kr?.health ?? "on-target"}
                  onChange={(event) =>
                    patchKr((item) => {
                      item.health = event.target.value as KeyResultHealth;
                    })
                  }
                  className={`${field} h-12`}
                >
                  {KR_HEALTH_ORDER.map((key) => (
                    <option key={key} value={key}>
                      {KR_HEALTH[key].label}
                    </option>
                  ))}
                </select>
              </label>
            </div>

            <div className="mt-4">
              <span className={fieldLabel}>Target</span>
              <div className="grid grid-cols-4 gap-1.5">
                <input
                  type="number"
                  value={metricStart}
                  onChange={(event) => setMetricStart(event.target.value)}
                  onBlur={patchMetric}
                  placeholder="Start"
                  aria-label="Start value"
                  className={`${field} h-11 text-[15px]`}
                />
                <input
                  type="number"
                  value={metricCurrent}
                  onChange={(event) => setMetricCurrent(event.target.value)}
                  onBlur={patchMetric}
                  placeholder="Now"
                  aria-label="Current value"
                  className={`${field} h-11 text-[15px]`}
                />
                <input
                  type="number"
                  value={metricTarget}
                  onChange={(event) => setMetricTarget(event.target.value)}
                  onBlur={patchMetric}
                  placeholder="Target"
                  aria-label="Target value"
                  className={`${field} h-11 text-[15px]`}
                />
                <input
                  value={metricUnit}
                  onChange={(event) => setMetricUnit(event.target.value)}
                  onBlur={patchMetric}
                  placeholder="Unit"
                  aria-label="Unit"
                  className={`${field} h-11 text-[15px]`}
                />
              </div>
            </div>

            <div className="mt-4">
              <QuarterlyEditor
                value={kr?.updates}
                onChange={(next) =>
                  patchKr((item) => {
                    item.updates = next;
                  })
                }
              />
            </div>

            <p className="mt-4 font-mono text-[12.5px] text-muted">
              Progress comes from its key initiatives: {kr ? `${krCounts(kr).done} of ${krCounts(kr).total} done` : ""}.
            </p>
          </>
        )}

        <button
          type="button"
          onClick={onClose}
          className="mt-6 h-12 w-full rounded-[2px] bg-ink text-[15px] font-medium text-sheet"
        >
          Done
        </button>
        <p className="mt-2.5 text-center font-mono text-[11.5px] text-muted/70">
          Changes save automatically.
        </p>

        {target.type === "keyResult" ? (
          <div className="mt-5 border-t border-rule pt-4">
            <p className="text-[12px] leading-relaxed text-muted">
              {kr && kr.actions.length > 0
                ? `Deleting this goal also removes its ${kr.actions.length} ${kr.actions.length === 1 ? "key initiative" : "key initiatives"}.`
                : "This goal has no key initiatives."}
            </p>
            <button
              type="button"
              onClick={() => {
                if (!confirmDelete) {
                  setConfirmDelete(true);
                  return;
                }
                patchObjective((item) => {
                  item.keyResults = item.keyResults.filter((entry) => entry.id !== kr?.id);
                });
                onClose();
              }}
              className={clsx(
                "mt-2.5 h-11 w-full rounded-[2px] border text-[14px] transition-colors",
                confirmDelete
                  ? "border-accent bg-accent-soft text-accent"
                  : "border-rule text-muted",
              )}
            >
              {confirmDelete ? "Tap again to delete" : "Delete key result"}
            </button>
          </div>
        ) : (
          <div className="mt-5 border-t border-rule pt-4">
            <p className="text-[12px] leading-relaxed text-muted">
              Deleting this objective also removes its {objective.keyResults.length}{" "}
              {objective.keyResults.length === 1 ? "key result" : "key results"} and{" "}
              {objectiveActionCount}{" "}
              {objectiveActionCount === 1 ? "key initiative" : "key initiatives"}.
            </p>
            <button
              type="button"
              onClick={() => {
                if (!confirmDelete) {
                  setConfirmDelete(true);
                  return;
                }
                update((draft) => {
                  draft.objectives = draft.objectives.filter(
                    (entry) => entry.id !== objective.id,
                  );
                  for (const milestone of draft.milestones) {
                    if (milestone.objectiveId === objective.id) {
                      milestone.objectiveId = undefined;
                    }
                  }
                });
                onClose();
              }}
              className={clsx(
                "mt-2.5 h-11 w-full rounded-[2px] border text-[14px] transition-colors",
                confirmDelete
                  ? "border-accent bg-accent-soft text-accent"
                  : "border-rule text-muted",
              )}
            >
              {confirmDelete ? "Tap again to delete" : "Delete objective"}
            </button>
          </div>
        )}
        </fieldset>
      </div>
    </div>
  );
}

export function MobilePlanner({ onAdd }: { onAdd: (kind: AddKind) => void }) {
  const doc = usePlan((state) => state.doc);
  const activeDepartment = usePlan((state) => state.activeDepartment);
  const select = usePlan((state) => state.select);
  const update = usePlan((state) => state.update);
  const sync = usePlan((state) => state.sync);

  const viewDoc = useMemo(
    () => filterDocByDepartment(doc, activeDepartment),
    [doc, activeDepartment],
  );

  const [tab, setTab] = useState<Tab>("tree");
  const [edit, setEdit] = useState<EditTarget | null>(null);
  const [manageDepartments, setManageDepartments] = useState(false);
  const [manageCompanies, setManageCompanies] = useState(false);
  const mainRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    mainRef.current?.scrollTo({ top: 0 });
  }, [tab]);

  const entries = useMemo<Entry[]>(() => {
    const list: Entry[] = [];
    for (const objective of viewDoc.objectives) {
      for (const kr of objective.keyResults) {
        for (const action of kr.actions) list.push({ action, objective, kr });
      }
    }
    return list;
  }, [viewDoc]);

  const toggleAction = (entry: Entry) => {
    const id = entry.action.id;
    update((draft) => {
      const apply = (action: Action) => {
        action.status = action.status === "implemented" ? "not-started" : "implemented";
      };
      for (const objective of draft.objectives) {
        for (const kr of objective.keyResults) {
          const action = kr.actions.find((item) => item.id === id);
          if (action) apply(action);
        }
      }
    });
  };

  const toggleMilestone = (milestone: Milestone) => {
    update((draft) => {
      const item = draft.milestones.find((entry) => entry.id === milestone.id);
      if (item) item.done = !item.done;
    });
  };

  const openAction = (entry: Entry) =>
    select({ type: "action", id: entry.action.id, objectiveId: entry.objective?.id });

  const addObjective = (companyId: string) => {
    const id = crypto.randomUUID();
    const color = COLOR_ORDER[doc.objectives.length % COLOR_ORDER.length];
    update((draft) => {
      draft.objectives.push({
        id,
        title: "",
        color,
        quarter: 0,
        companyId,
        departmentId: activeDepartment ?? undefined,
        keyResults: [],
      });
    });
    setEdit({ type: "objective", objectiveId: id });
  };

  const addAction = (objectiveId: string, krId: string) => {
    const id = crypto.randomUUID();
    const start = todayIso().startsWith(String(doc.year))
      ? todayIso()
      : `${doc.year}-01-05`;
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

  const addCompanyObjective = () => {
    const id = crypto.randomUUID();
    const color =
      COMPANY_COLOR_ORDER[(doc.companyObjectives ?? []).length % COMPANY_COLOR_ORDER.length];
    update((draft) => {
      draft.companyObjectives ??= [];
      draft.companyObjectives.push({ id, title: "", color });
    });
    setEdit({ type: "company", companyId: id });
  };

  const addKeyResult = (objectiveId: string) => {
    const objective = doc.objectives.find((item) => item.id === objectiveId);
    if (!objective) return;
    const id = crypto.randomUUID();
    const due = objective.quarter
      ? quarterRange(doc.year, objective.quarter).end
      : `${doc.year}-12-31`;
    update((draft) => {
      const item = draft.objectives.find((entry) => entry.id === objectiveId);
      if (item) item.keyResults.push({ id, title: "", due, actions: [] });
    });
    setEdit({ type: "keyResult", objectiveId, krId: id });
  };

  return (
    <div className="flex h-full flex-col bg-paper">
      <header
        className="shrink-0 border-b border-rule bg-sheet"
        style={{ paddingTop: "env(safe-area-inset-top)" }}
      >
        <div className="flex h-14 min-w-0 items-center gap-2 px-4">
          <div className="flex h-7 shrink-0 items-center justify-center rounded-[2px] bg-ink px-2 font-mono text-[9.5px] font-semibold tracking-[0.07em] text-sheet">
            SBN OKR
          </div>
          <div className="flex min-w-0 flex-1 items-center gap-1.5">
            <YearSwitcher />
            <span className="shrink-0 text-[15px] text-muted">—</span>
            <DepartmentSwitcher
              onManage={() => setManageDepartments(true)}
              onManageCompanies={() => setManageCompanies(true)}
            />
          </div>
          <div className="flex shrink-0 items-center gap-2">
            <FeedbackButton compact />
            <MobileSync />
          </div>
        </div>
        {sync === "error" ? (
          <div className="border-t border-rule bg-accent-soft/40 px-4 py-1.5 font-mono text-[12.5px] text-accent">
            Offline — changes stay on this phone and sync when the server returns.
          </div>
        ) : null}
      </header>

      <div ref={mainRef} className="min-h-0 flex-1 overflow-y-auto">
        {tab === "now" ? (
          <NowView
            doc={viewDoc}
            entries={entries}
            openAction={openAction}
            toggleAction={toggleAction}
            openMilestone={(milestone) => select({ type: "milestone", id: milestone.id })}
            toggleMilestone={toggleMilestone}
            openFixed={(fixed) => select({ type: "fixed", id: fixed.id })}
          />
        ) : null}
        {tab === "tree" ? (
          <TreeView
            doc={viewDoc}
            entries={entries}
            openAction={openAction}
            toggleAction={toggleAction}
            onAddCompany={addCompanyObjective}
            onEditObjective={(objectiveId) => setEdit({ type: "objective", objectiveId })}
            onAddObjective={addObjective}
            onEditKeyResult={(objectiveId, krId) =>
              setEdit({ type: "keyResult", objectiveId, krId })
            }
            onAddKeyResult={addKeyResult}
            onAddAction={addAction}
          />
        ) : null}
        {tab === "company" ? (
          <CompanyObjectivesPage />
        ) : null}
        {tab === "dates" ? (
          <DatesView
            doc={doc}
            openMilestone={(milestone) => select({ type: "milestone", id: milestone.id })}
            toggleMilestone={toggleMilestone}
            openFixed={(fixed) => select({ type: "fixed", id: fixed.id })}
            onAdd={onAdd}
          />
        ) : null}
      </div>

      <nav
        className="flex shrink-0 items-stretch border-t border-rule bg-sheet"
        style={{ paddingBottom: "env(safe-area-inset-bottom)" }}
        aria-label="Mobile navigation"
      >
        {(
          [
            ["now", "Now", Compass],
            ["tree", "OKRs", ListTree],
            ["company", "Company", Target],
            ["dates", "Dates", CalendarDays],
          ] as const
        ).map(([value, label, Icon]) => (
          <button
            key={value}
            type="button"
            onClick={() => setTab(value)}
            aria-current={tab === value ? "page" : undefined}
            className={clsx(
              "relative flex flex-1 flex-col items-center justify-center gap-0.5 py-2",
              tab === value ? "text-ink" : "text-muted",
            )}
          >
            {tab === value ? (
              <span className="absolute top-0 h-[2px] w-7 bg-ink" />
            ) : null}
            <Icon size={20} strokeWidth={tab === value ? 2.2 : 1.7} />
            <span className="text-[12.5px]">{label}</span>
          </button>
        ))}
      </nav>

      {manageDepartments ? (
        <div className="fixed inset-0 z-[90] bg-paper">
          <DepartmentsPage onClose={() => setManageDepartments(false)} />
        </div>
      ) : null}

      {manageCompanies ? (
        <div className="fixed inset-0 z-[90] bg-paper">
          <CompanyObjectivesPage onClose={() => setManageCompanies(false)} />
        </div>
      ) : null}

      {edit ? (
        edit.type === "company" ? (
          <CompanyEditSheet
            key={`company-${edit.companyId}`}
            companyId={edit.companyId}
            doc={doc}
            onClose={() => setEdit(null)}
          />
        ) : (
          <EditSheet
            key={
              edit.type === "keyResult"
                ? `kr-${edit.krId}`
                : `objective-${edit.objectiveId}`
            }
            target={edit}
            doc={doc}
            onClose={() => setEdit(null)}
          />
        )
      ) : null}
    </div>
  );
}
