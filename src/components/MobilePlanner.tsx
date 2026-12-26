"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import {
  CalendarDays,
  Check,
  ChevronDown,
  ChevronRight,
  ChevronsDownUp,
  ChevronsUpDown,
  Compass,
  Diamond,
  EllipsisVertical,
  ListChecks,
  ListTree,
  Pencil,
  Plus,
  Search,
  Target,
  X,
} from "lucide-react";
import clsx from "clsx";
import { usePlan } from "@/lib/store";
import {
  COMPANY_COLORS,
  COMPANY_COLOR_ORDER,
  COLOR_ORDER,
  OBJECTIVE_COLORS,
  STATUS,
} from "@/lib/colors";
import { getCompanyGroups } from "@/lib/companies";
import { krCounts, krProgress, objectiveProgress } from "@/lib/rows";
import {
  addDays,
  dayDiff,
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
  Milestone,
  Objective,
} from "@/lib/types";
import type { AddKind } from "./Header";
import { AutoTextarea, Progress } from "./ui";

type Entry = { action: Action; objective?: Objective; kr?: KeyResult };
type Tab = "now" | "plan" | "tree" | "dates" | "okrs";
type PlanMode = "date" | "objective";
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
  const label =
    sync === "saving" ? "Saving" : sync === "error" ? "Local only" : sync === "local" ? "Local" : "Saved";
  const color =
    sync === "saving" ? "#A07329" : sync === "error" ? "#B0422A" : sync === "local" ? "#8A8F88" : "#5B7355";

  return (
    <span className="flex items-center gap-1.5 font-mono text-[12.5px] text-muted">
      <span className="inline-block size-[5px] rounded-full" style={{ backgroundColor: color }} />
      {label}
    </span>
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
}: {
  entry: Entry;
  today: string;
  grouped?: boolean;
  onOpen: () => void;
  onToggle: () => void;
  onMenu?: () => void;
}) {
  const { action, objective, kr } = entry;
  const done = action.status === "done";
  const blocked = action.status === "blocked";
  const overdue = !done && dayDiff(today, action.end) > 0;
  const color = objective ? OBJECTIVE_COLORS[objective.color].base : "#53666E";

  return (
    <div
      className="flex items-start gap-2.5 border-b border-rule/50 px-4 py-3 last:border-b-0"
      style={done ? { backgroundColor: STATUS.done.soft, color: OBJECTIVE_COLORS.moss.deep } : undefined}
    >
      <button
        type="button"
        onClick={onToggle}
        aria-label={done ? `Mark ${action.title} not done` : `Mark ${action.title} done`}
        className={clsx(
          "mt-[1px] flex size-[20px] shrink-0 items-center justify-center rounded-[2px] border transition-colors",
          done ? "border-transparent text-sheet" : "border-ink/25 bg-sheet active:border-ink/60",
        )}
        style={{ backgroundColor: done ? STATUS.done.color : undefined }}
      >
        {done ? <Check size={13} strokeWidth={3} /> : null}
      </button>

      <button type="button" onClick={onOpen} className="min-w-0 flex-1 text-left">
        <span
          className={clsx(
            "block leading-[1.35]",
            grouped ? "text-[15px]" : "text-[17px]",
            done && "done-strike",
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
          <span className={clsx("flex min-w-0 items-center gap-1.5", !grouped && "text-muted")}>
            <span
              className="inline-block size-[5px] shrink-0 rounded-full"
              style={{ backgroundColor: color }}
            />
            <span className="truncate">
              {objective
                ? `${objective.title}${kr && !grouped ? ` · ${kr.title}` : ""}`
                : "Business as usual"}
            </span>
          </span>
          <span
            className={grouped ? undefined : "mt-0.5 block"}
            style={{ color: overdue ? "#B0422A" : undefined }}
          >
            {formatRange(action.start, action.end)}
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
  const open = sorted.filter((entry) => entry.action.status !== "done");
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
  const done = entries.filter((entry) => entry.action.status === "done").length;
  const milestones = [...doc.milestones]
    .filter((milestone) => !milestone.done)
    .sort((a, b) => a.date.localeCompare(b.date))
    .slice(0, 3);
  const fixed = [...doc.fixed]
    .filter((item) => item.end >= today)
    .sort((a, b) => a.start.localeCompare(b.start))
    .slice(0, 3);

  const dateLabel = new Date().toLocaleDateString("en-GB", {
    weekday: "short",
    day: "numeric",
    month: "short",
  });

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

function PlanView({
  doc,
  entries,
  openAction,
  toggleAction,
}: {
  doc: ReturnType<typeof usePlan.getState>["doc"];
  entries: Entry[];
  openAction: (entry: Entry) => void;
  toggleAction: (entry: Entry) => void;
}) {
  const today = todayIso();
  const [mode, setMode] = useState<PlanMode>("objective");
  const [filter, setFilter] = useState<Filter>("all");
  const [collapsed, setCollapsed] = useState<string[]>([]);
  const [query, setQuery] = useState("");
  const needle = query.trim().toLowerCase();

  const visible = entries.filter((entry) => {
    if (filter === "open" && entry.action.status === "done") return false;
    if (filter === "done" && entry.action.status !== "done") return false;
    if (!needle) return true;
    const haystack = `${entry.action.title} ${entry.objective?.title ?? "business as usual"} ${entry.kr?.title ?? ""}`;
    return haystack.toLowerCase().includes(needle);
  });

  if (mode === "objective") {
    // Keep the original order within each group of open or completed actions.
    visible.sort((a, b) => Number(a.action.status === "done") - Number(b.action.status === "done"));
  }

  const objectiveGroups = doc.objectives
    .map((objective) => ({
      objective,
      actions: visible.filter((entry) => entry.objective?.id === objective.id),
    }))
    .filter(({ actions }) => actions.length > 0 || (!needle && filter === "all"));
  const bau = visible.filter((entry) => !entry.objective);
  const matchesCompany = (objective: Objective, companyId: string) =>
    companyId === "unassigned"
      ? !(doc.companyObjectives ?? []).some((company) => company.id === objective.companyId)
      : objective.companyId === companyId;
  const companyPlanGroups = getCompanyGroups(doc)
    .map((group) => ({
      company: group.company,
      objectives: objectiveGroups.filter(({ objective }) =>
        matchesCompany(objective, group.company.id),
      ),
    }))
    .filter((group) => group.objectives.length > 0);
  const companyKeys = companyPlanGroups.map(({ company }) => `company:${company.id}`);
  const groupIds = [
    ...companyKeys,
    ...objectiveGroups.map(({ objective }) => objective.id),
  ];
  if (bau.length) groupIds.push("bau");
  const allCollapsed = groupIds.every((id) => collapsed.includes(id));

  function toggleSection(id: string) {
    setCollapsed((ids) =>
      ids.includes(id) ? ids.filter((key) => key !== id) : [...ids, id],
    );
  }

  function toggleAll() {
    const resultIds = objectiveGroups.flatMap(({ objective }) =>
      objective.keyResults.map((kr) => `kr:${kr.id}`),
    );
    setCollapsed(allCollapsed ? [] : [...companyKeys, ...groupIds, ...resultIds]);
  }

  function renderAction(entry: Entry) {
    return (
      <ActionRow
        key={entry.action.id}
        entry={entry}
        today={today}
        grouped={mode === "objective"}
        onOpen={() => openAction(entry)}
        onToggle={() => toggleAction(entry)}
      />
    );
  }

  function groupHeader(id: string, title: string, color: string, progress?: number) {
    const expanded = !collapsed.includes(id);
    return (
      <h2>
        <button
          type="button"
          aria-expanded={expanded}
          onClick={() => toggleSection(id)}
          className="flex min-h-12 w-full items-center gap-2 border-t-[3px] border-b border-rule px-4 py-2.5 text-left"
          style={{ borderTopColor: color }}
        >
          <span className="min-w-0 flex-1 wrap-anywhere text-[18px] font-bold leading-tight">
            {title}
          </span>
          {progress !== undefined ? (
            <span className="font-mono text-[12.5px] text-muted">{Math.round(progress)}%</span>
          ) : null}
          {expanded ? <ChevronDown size={18} /> : <ChevronRight size={18} />}
        </button>
      </h2>
    );
  }

  const months = monthNames();
  const groups = months
    .map((label, index) => ({
      label,
      entries: visible
        .filter((entry) => Number(entry.action.start.slice(5, 7)) === index + 1)
        .sort((a, b) => a.action.start.localeCompare(b.action.start)),
    }))
    .filter((group) => group.entries.length > 0);

  return (
    <div className="pb-6">
      <div className="px-4 pt-5">
        <div className="flex items-center justify-between gap-2">
          <h1 className="text-[36px] font-semibold leading-none tracking-[-0.035em]">Plan</h1>
          {mode === "objective" && groupIds.length > 0 ? (
            <button
              type="button"
              className="-my-1 flex min-h-11 items-center gap-1.5 text-[13px] font-medium text-ink/80"
              onClick={toggleAll}
            >
              {allCollapsed ? <ChevronsUpDown size={16} /> : <ChevronsDownUp size={16} />}
              {allCollapsed ? "Expand all" : "Collapse all"}
            </button>
          ) : null}
        </div>
        <p className="mt-2 font-mono text-[13px] text-muted">
          {entries.length} initiatives · {entries.filter((entry) => entry.action.status === "done").length} done
        </p>
      </div>

      <div className="sticky top-0 z-10 mt-4 border-y border-rule bg-paper/95 px-4 py-2.5 backdrop-blur">
        <div className="flex rounded-[2px] border border-rule bg-sheet p-[2px]">
          {(
            [
              ["date", "By date"],
              ["objective", "By objective"],
            ] as const
          ).map(([value, label]) => (
            <button
              key={value}
              type="button"
              onClick={() => setMode(value)}
              className={clsx(
                "flex-1 rounded-[1px] py-2 text-[13px]",
                mode === value ? "bg-ink text-sheet" : "text-muted",
              )}
            >
              {label}
            </button>
          ))}
        </div>

        <div className="mt-2 flex gap-1.5">
          <label className="relative min-w-0 flex-1">
            <Search
              size={15}
              className="pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 text-muted"
            />
            <input
              value={query}
              onChange={(event) => {
                setQuery(event.target.value);
                setCollapsed([]);
              }}
              placeholder="Find an initiative"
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
                ["open", "Open"],
                ["all", "All"],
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
      </div>

      {visible.length === 0 ? (
        <div className="px-4 py-14 text-center">
          <p className="text-[14px] text-muted">Nothing matches.</p>
          <button
            type="button"
            onClick={() => {
              setQuery("");
              setFilter("all");
            }}
            className="mt-2 text-[14px] font-medium underline decoration-rule underline-offset-4"
          >
            Clear filters
          </button>
        </div>
      ) : mode === "date" ? (
        <div className="mt-2">
          {groups.map((group) => (
            <Section key={group.label} title={group.label} meta={`${group.entries.length}`}>
              {group.entries.map(renderAction)}
            </Section>
          ))}
        </div>
      ) : (
        <div className="mt-2">
          {companyPlanGroups.map(({ company, objectives }) => {
            const companyKey = `company:${company.id}`;
            const companyPalette = COMPANY_COLORS[company.color];
            const companyExpanded = !collapsed.includes(companyKey);
            return (
              <section
                key={company.id}
                className="mt-6 border-l-[6px]"
                style={{ borderColor: companyPalette.base }}
              >
                <button
                  type="button"
                  aria-expanded={companyExpanded}
                  onClick={() => toggleSection(companyKey)}
                  className="flex w-full items-center gap-2 px-4 py-2.5 text-left"
                  style={{ backgroundColor: companyPalette.soft }}
                >
                  <div className="min-w-0 flex-1">
                    <div
                      className="font-mono text-[10px] font-medium"
                      style={{ color: companyPalette.deep }}
                    >
                      company objective
                    </div>
                    <h2
                      className="text-[19px] font-semibold leading-tight"
                      style={{ color: companyPalette.deep }}
                    >
                      {company.title}
                    </h2>
                  </div>
                  <span className="shrink-0 font-mono text-[11.5px] text-muted">
                    {objectives.length} team{" "}
                    {objectives.length === 1 ? "objective" : "objectives"}
                  </span>
                  {companyExpanded ? (
                    <ChevronDown size={18} />
                  ) : (
                    <ChevronRight size={18} />
                  )}
                </button>

                {companyExpanded
                  ? objectives.map(({ objective, actions }) => {
                      const palette = OBJECTIVE_COLORS[objective.color];
                      const progress = objectiveProgress(objective);
                      return (
                        <div key={objective.id} className="mt-4">
                          {groupHeader(
                            objective.id,
                            objective.title || "Untitled objective",
                            palette.base,
                            progress,
                          )}
                          {!collapsed.includes(objective.id) &&
                            objective.keyResults.map((kr) => {
                              const krEntries = actions.filter(
                                (entry) => entry.kr?.id === kr.id,
                              );
                              if (krEntries.length === 0) return null;
                              const resultId = `kr:${kr.id}`;
                              const expanded = !collapsed.includes(resultId);
                              const counts = krCounts(kr);
                              return (
                                <div
                                  key={kr.id}
                                  className="border-b border-ink/20 last:border-b-0"
                                >
                                  <h3>
                                    <button
                                      type="button"
                                      aria-expanded={expanded}
                                      onClick={() => toggleSection(resultId)}
                                      className="flex min-h-11 w-full items-center gap-2 px-4 py-2.5 text-left"
                                    >
                                      <span className="min-w-0 flex-1 text-[16px] font-semibold leading-snug text-balance wrap-anywhere">
                                        {kr.title || "Untitled key result"}
                                      </span>
                                      <span className="shrink-0 font-mono text-[12.5px] text-muted">
                                        {counts.done}/{counts.total}
                                      </span>
                                      {expanded ? (
                                        <ChevronDown size={16} />
                                      ) : (
                                        <ChevronRight size={16} />
                                      )}
                                    </button>
                                  </h3>
                                  {expanded && krEntries.map(renderAction)}
                                </div>
                              );
                            })}
                        </div>
                      );
                    })
                  : null}
              </section>
            );
          })}

          {bau.length > 0 ? (
            <section className="mt-6">
              {groupHeader("bau", "Business as usual", OBJECTIVE_COLORS.steel.base)}
              {!collapsed.includes("bau") && bau.map(renderAction)}
            </section>
          ) : null}
        </div>
      )}
    </div>
  );
}

type TreeMenuTarget =
  | { kind: "company"; title: string; companyId: string }
  | { kind: "objective"; title: string; objectiveId: string }
  | { kind: "kr"; title: string; objectiveId: string; krId: string }
  | { kind: "bau"; title: string }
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
  onEditCompany,
  onAddCompany,
  onEditObjective,
  onAddObjective,
  onEditKeyResult,
  onAddKeyResult,
  onAddAction,
  onAddBau,
}: {
  doc: ReturnType<typeof usePlan.getState>["doc"];
  entries: Entry[];
  openAction: (entry: Entry) => void;
  toggleAction: (entry: Entry) => void;
  onEditCompany: (companyId: string) => void;
  onAddCompany: () => void;
  onEditObjective: (objectiveId: string) => void;
  onAddObjective: (companyId: string) => void;
  onEditKeyResult: (objectiveId: string, krId: string) => void;
  onAddKeyResult: (objectiveId: string) => void;
  onAddAction: (objectiveId: string, krId: string) => void;
  onAddBau: () => void;
}) {
  const today = todayIso();
  const [filter, setFilter] = useState<Filter>("all");
  const [query, setQuery] = useState("");
  const [collapsed, setCollapsed] = useState<string[]>([]);
  const [menu, setMenu] = useState<TreeMenuTarget | null>(null);
  const needle = query.trim().toLowerCase();
  const filtering = filter !== "all" || Boolean(needle);
  const companies = doc.companyObjectives ?? [];
  const treeEntries = entries.filter((entry) => entry.objective);
  const bauTotal = entries.filter((entry) => !entry.objective).length;

  const matchesFilter = (entry: Entry) => {
    if (filter === "open" && entry.action.status === "done") return false;
    if (filter === "done" && entry.action.status !== "done") return false;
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

  const bauEntries = entries.filter((entry) => {
    if (entry.objective || !matchesFilter(entry)) return false;
    if (!needle) return true;
    return entry.action.title.toLowerCase().includes(needle);
  });

  const bauKey = "section:bau";
  const bauExpanded = !collapsed.includes(bauKey);

  const toggleSection = (key: string) =>
    setCollapsed((keys) =>
      keys.includes(key) ? keys.filter((item) => item !== key) : [...keys, key],
    );

  const menuActions = (target: TreeMenuTarget): TreeMenuAction[] => {
    if (target.kind === "company") {
      return [
        {
          label: "Add team objective",
          hint: "A new objective under this company",
          Icon: Plus,
          run: () => onAddObjective(target.companyId),
        },
        {
          label: "Edit company objective",
          hint: "Title and colour",
          Icon: Pencil,
          run: () => onEditCompany(target.companyId),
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
          label: "Edit team objective",
          hint: "Title, colour and company",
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
    if (target.kind === "bau") {
      return [
        {
          label: "Add business as usual",
          hint: "A dated item that is not tied to a key result",
          Icon: Plus,
          run: onAddBau,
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

  const groups = getCompanyGroups(doc)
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
        <h1 className="text-[36px] font-semibold leading-none tracking-[-0.035em]">Tree</h1>
        <p className="mt-2 font-mono text-[13px] leading-relaxed text-muted">
          {companies.length} company · {doc.objectives.length} team · {treeEntries.length} key
          initiatives
          <br />
          {bauTotal} in business as usual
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
                      <span className="text-muted">
                        {" · "}
                        {teams.length} team {teams.length === 1 ? "objective" : "objectives"}
                      </span>
                    </div>
                    <h2
                      className="mt-0.5 text-[19px] font-semibold leading-tight"
                      style={{ color: companyPalette.deep }}
                    >
                      {company.title}
                    </h2>
                  </div>
                </button>
                {editableCompany ? (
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
                    const teamPalette = OBJECTIVE_COLORS[objective.color];
                    const teamExpanded = !collapsed.includes(teamKey);
                    const progress = objectiveProgress(objective);
                    return (
                      <div key={objective.id} className="mt-4">
                        <div className="flex items-center gap-1">
                          <button
                            type="button"
                            aria-expanded={teamExpanded}
                            onClick={() => toggleSection(teamKey)}
                            className="flex min-w-0 flex-1 items-start gap-2 border-t-[3px] px-4 pt-3 pb-2 text-left"
                            style={{ borderTopColor: teamPalette.base }}
                          >
                            <span className="mt-1.5 shrink-0 text-muted">
                              {teamExpanded ? <ChevronDown size={17} /> : <ChevronRight size={17} />}
                            </span>
                            <div className="min-w-0 flex-1">
                              <div className="font-mono text-[11.5px] text-muted">
                                {objective.quarter
                                  ? `Lead Q${objective.quarter}`
                                  : "Sustaining"}
                              </div>
                              <h3 className="mt-0.5 text-[20px] font-semibold leading-tight tracking-[-0.02em]">
                                {objective.title || "Untitled objective"}
                              </h3>
                              <div className="mt-1.5 flex items-center gap-2">
                                <Progress
                                  value={progress}
                                  color={teamPalette.base}
                                  className="max-w-[170px]"
                                />
                                <span className="font-mono text-[11px] text-muted">
                                  {Math.round(progress)}%
                                </span>
                              </div>
                            </div>
                          </button>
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
                            className="mr-2 mt-3 shrink-0 p-1.5 text-muted active:text-ink"
                          >
                            <EllipsisVertical size={16} />
                          </button>
                        </div>

                        {teamExpanded ? (
                          <>
                            {krs.map(({ kr, actions }) => {
                              const krKey = `kr:${kr.id}`;
                              const krExpanded = !collapsed.includes(krKey);
                              const counts = krCounts(kr);
                              return (
                                <div key={kr.id} className="mt-2">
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
                                      <span className="min-w-0 flex-1 text-[15px] font-semibold leading-snug">
                                        {kr.title || "Untitled key result"}
                                      </span>
                                      <span className="shrink-0 font-mono text-[11px] text-muted">
                                        {counts.done}/{counts.total}
                                      </span>
                                    </button>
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
                                  </div>
                                  {krExpanded ? (
                                    <>
                                      {actions.map((entry) => (
                                        <ActionRow
                                          key={entry.action.id}
                                          entry={entry}
                                          today={today}
                                          grouped
                                          onOpen={() => openAction(entry)}
                                          onToggle={() => toggleAction(entry)}
                                          onMenu={() =>
                                            setMenu({
                                              kind: "action",
                                              entry,
                                              title: entry.action.title || "Untitled initiative",
                                            })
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

      {!filtering || bauEntries.length > 0 ? (
        <section
          className="mt-6 border-l-[6px]"
          style={{ borderColor: COMPANY_COLORS.graphite.base }}
        >
          <div
            className="flex items-center gap-1"
            style={{ backgroundColor: COMPANY_COLORS.graphite.soft }}
          >
            <button
              type="button"
              aria-expanded={bauExpanded}
              onClick={() => toggleSection(bauKey)}
              className="flex min-w-0 flex-1 items-center gap-2 px-4 py-2.5 text-left"
            >
              <span className="shrink-0" style={{ color: COMPANY_COLORS.graphite.deep }}>
                {bauExpanded ? <ChevronDown size={18} /> : <ChevronRight size={18} />}
              </span>
              <div className="min-w-0 flex-1">
                <div
                  className="font-mono text-[10px] font-medium"
                  style={{ color: COMPANY_COLORS.graphite.deep }}
                >
                  no key result
                  <span className="text-muted">
                    {" · "}
                    {bauEntries.length} {bauEntries.length === 1 ? "initiative" : "initiatives"}
                  </span>
                </div>
                <h2
                  className="mt-0.5 text-[19px] font-semibold leading-tight"
                  style={{ color: COMPANY_COLORS.graphite.deep }}
                >
                  Business as usual
                </h2>
              </div>
            </button>
            <button
              type="button"
              onClick={() => setMenu({ kind: "bau", title: "Business as usual" })}
              aria-label="Actions for business as usual"
              className="mr-2 shrink-0 p-1.5 text-muted active:text-ink"
            >
              <EllipsisVertical size={16} />
            </button>
          </div>

          {bauExpanded ? (
            bauEntries.length === 0 ? (
              <p className="px-4 py-3 text-[13px] text-muted">
                Nothing here yet. Use the ⋮ menu to add work that carries dates but does not
                move a key result.
              </p>
            ) : (
              bauEntries.map((entry) => (
                <ActionRow
                  key={entry.action.id}
                  entry={entry}
                  today={today}
                  grouped
                  onOpen={() => openAction(entry)}
                  onToggle={() => toggleAction(entry)}
                  onMenu={() =>
                    setMenu({
                      kind: "action",
                      entry,
                      title: entry.action.title || "Untitled initiative",
                    })
                  }
                />
              ))
            )
          ) : null}
        </section>
      ) : null}

      <button
        type="button"
        onClick={onAddCompany}
        className="mx-4 mt-8 flex w-[calc(100%-2rem)] items-center gap-1.5 border-t border-rule pt-3 pb-1 text-[12.5px] text-muted active:text-ink"
      >
        <Plus size={13} /> New company objective
      </button>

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
          <button
            type="button"
            onClick={() => onAdd("milestone")}
            aria-label="Add milestone"
            className="p-1 text-muted active:text-ink"
          >
            <Plus size={15} />
          </button>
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
          <button
            type="button"
            onClick={() => onAdd("fixed")}
            aria-label="Add fixed date"
            className="p-1 text-muted active:text-ink"
          >
            <Plus size={15} />
          </button>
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

function OkrsView({
  doc,
  onEditCompany,
  onAddCompany,
  onEditObjective,
  onEditKeyResult,
  onAddKeyResult,
  onAddObjective,
}: {
  doc: ReturnType<typeof usePlan.getState>["doc"];
  onEditCompany: (companyId: string) => void;
  onAddCompany: () => void;
  onEditObjective: (objectiveId: string) => void;
  onEditKeyResult: (objectiveId: string, krId: string) => void;
  onAddKeyResult: (objectiveId: string) => void;
  onAddObjective: (companyId: string) => void;
}) {
  const groups = getCompanyGroups(doc);

  return (
    <div className="pb-8">
      <div className="px-4 pt-5">
        <h1 className="text-[36px] font-semibold leading-none tracking-[-0.035em]">OKRs</h1>
        <p className="mt-2 font-mono text-[13px] text-muted">
          {doc.objectives.length} team objectives ·{" "}
          {(doc.companyObjectives ?? []).length}{" "}
          {(doc.companyObjectives ?? []).length === 1
            ? "company objective"
            : "company objectives"}
        </p>
      </div>

      {groups.map(({ company, objectives }) => {
        const companyPalette = COMPANY_COLORS[company.color];
        const editable = company.id !== "unassigned";
        return (
          <section
            key={company.id}
            className="mt-6 border-l-[6px]"
            style={{ borderColor: companyPalette.base }}
          >
            <button
              type="button"
              disabled={!editable}
              onClick={() => editable && onEditCompany(company.id)}
              className="flex w-full flex-wrap items-center gap-x-2 gap-y-1 px-4 py-2.5 text-left active:bg-paper/60"
              style={{ backgroundColor: companyPalette.soft }}
            >
              <span
                className="font-mono text-[10px] font-medium"
                style={{ color: companyPalette.deep }}
              >
                company objective
              </span>
              <h2
                className="text-[20px] font-semibold leading-tight tracking-[-0.02em]"
                style={{ color: companyPalette.deep }}
              >
                {company.title}
              </h2>
              <span className="font-mono text-[11.5px] text-muted">
                {objectives.length} team {objectives.length === 1 ? "objective" : "objectives"}
              </span>
              {editable ? (
                <Pencil size={13} className="ml-auto text-muted/50" />
              ) : null}
            </button>

            {objectives.map((objective) => {
              const palette = OBJECTIVE_COLORS[objective.color];
              const progress = objectiveProgress(objective);
              return (
                <div key={objective.id} className="mt-4">
                  <button
                    type="button"
                    onClick={() => onEditObjective(objective.id)}
                    className="block w-full border-t-[3px] px-4 pt-3 text-left active:bg-paper/60"
                    style={{ borderColor: palette.base }}
                  >
                    <div className="flex items-baseline justify-between gap-2">
                      <span className="font-mono text-[12.5px] text-muted">
                        {objective.quarter ? `Lead Q${objective.quarter}` : "Sustaining"}
                      </span>
                      <span className="flex shrink-0 items-center gap-1.5 font-mono text-[12px] text-muted">
                        {Math.round(progress)}%
                        <Pencil size={13} className="text-muted/50" />
                      </span>
                    </div>
                    <h2 className="mt-1 text-[26px] font-semibold leading-tight tracking-[-0.02em]">
                      {objective.title || "Untitled objective"}
                    </h2>
                    <div className="mt-2">
                      <Progress value={progress} color={palette.base} />
                    </div>
                  </button>

                  <div className="mt-3">
                    {objective.keyResults.map((kr) => {
                      const counts = krCounts(kr);
                      const value = krProgress(kr);
                      return (
                        <button
                          key={kr.id}
                          type="button"
                          onClick={() => onEditKeyResult(objective.id, kr.id)}
                          className="block w-full border-t border-rule/60 px-4 py-3 text-left active:bg-paper/60"
                        >
                          <div className="flex items-start gap-2">
                            <span className="min-w-0 flex-1 text-[16px] leading-snug">
                              {kr.title || "Untitled key result"}
                            </span>
                            <span className="flex shrink-0 items-center gap-1.5 font-mono text-[12.5px] text-muted">
                              {Math.round(value)}%
                              <Pencil size={12} className="text-muted/50" />
                            </span>
                          </div>
                          <div className="mt-1.5 flex items-center gap-2">
                            <Progress value={value} color={palette.base} />
                          </div>
                          <p className="mt-1 font-mono text-[12.5px] text-muted">
                            {counts.done}/{counts.total} initiatives · due {formatShort(kr.due)}
                            {value === 100 && counts.total > 0 ? " · complete" : ""}
                          </p>
                        </button>
                      );
                    })}

                    <button
                      type="button"
                      onClick={() => onAddKeyResult(objective.id)}
                      className="flex w-full items-center justify-center gap-1.5 border-t border-dashed border-rule py-3.5 text-[14px] text-muted active:bg-paper/60"
                    >
                      <Plus size={14} /> Add key result
                    </button>
                  </div>
                </div>
              );
            })}

            {editable ? (
              <button
                type="button"
                onClick={() => onAddObjective(company.id)}
                className="mx-4 mt-3 flex w-[calc(100%-2rem)] items-center justify-center gap-1.5 border border-dashed border-rule py-3.5 text-[14px] text-muted active:bg-paper/60"
              >
                <Plus size={14} /> Add team objective
              </button>
            ) : null}
          </section>
        );
      })}

      <button
        type="button"
        onClick={onAddCompany}
        className="mx-4 mt-6 flex w-[calc(100%-2rem)] items-center justify-center gap-1.5 border border-dashed border-rule py-3.5 text-[14px] text-muted active:bg-paper/60"
      >
        <Plus size={14} /> Add company objective
      </button>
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
              {teamCount} team {teamCount === 1 ? "objective" : "objectives"}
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
            Deleting this company objective leaves its {teamCount} team{" "}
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
  const [confirmDelete, setConfirmDelete] = useState(false);
  const objective = doc.objectives.find((item) => item.id === target.objectiveId);
  const kr =
    target.type === "keyResult"
      ? objective?.keyResults.find((item) => item.id === target.krId)
      : undefined;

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

        {target.type === "objective" ? (
          <>
            <label className="mt-5 block">
              <span className={fieldLabel}>Title</span>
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
            </label>

            <label className="mt-4 block">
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
                <option value="">Unassigned</option>
                {(doc.companyObjectives ?? []).map((company) => (
                  <option key={company.id} value={company.id}>
                    {company.title}
                  </option>
                ))}
              </select>
            </label>

            <label className="mt-4 block">
              <span className={fieldLabel}>Lead quarter</span>
              <select
                value={objective.quarter}
                onChange={(event) =>
                  patchObjective((item) => {
                    item.quarter = Number(event.target.value) as Objective["quarter"];
                  })
                }
                className={`${field} h-12`}
              >
                <option value={0}>No lead quarter</option>
                <option value={1}>Lead Q1</option>
                <option value={2}>Lead Q2</option>
                <option value={3}>Lead Q3</option>
                <option value={4}>Lead Q4</option>
              </select>
            </label>

            <div className="mt-4">
              <span className={fieldLabel}>Colour</span>
              <div className="flex items-center gap-2.5">
                {(Object.keys(OBJECTIVE_COLORS) as (keyof typeof OBJECTIVE_COLORS)[]).map(
                  (color) => (
                    <button
                      key={color}
                      type="button"
                      aria-label={OBJECTIVE_COLORS[color].label}
                      aria-pressed={objective.color === color}
                      onClick={() =>
                        patchObjective((item) => {
                          item.color = color;
                        })
                      }
                      className="size-8 rounded-[3px] border-2"
                      style={{
                        backgroundColor: OBJECTIVE_COLORS[color].base,
                        borderColor:
                          objective.color === color ? "#15181A" : "transparent",
                      }}
                    />
                  ),
                )}
              </div>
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

            <label className="mt-4 block">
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
      </div>
    </div>
  );
}

export function MobilePlanner({ onAdd }: { onAdd: (kind: AddKind) => void }) {
  const doc = usePlan((state) => state.doc);
  const select = usePlan((state) => state.select);
  const update = usePlan((state) => state.update);
  const sync = usePlan((state) => state.sync);

  const [tab, setTab] = useState<Tab>("now");
  const [edit, setEdit] = useState<EditTarget | null>(null);
  const mainRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    mainRef.current?.scrollTo({ top: 0 });
  }, [tab]);

  const entries = useMemo<Entry[]>(() => {
    const list: Entry[] = [];
    for (const objective of doc.objectives) {
      for (const kr of objective.keyResults) {
        for (const action of kr.actions) list.push({ action, objective, kr });
      }
    }
    for (const action of doc.bau) list.push({ action });
    return list;
  }, [doc]);

  const toggleAction = (entry: Entry) => {
    const id = entry.action.id;
    update((draft) => {
      const apply = (action: Action) => {
        action.status = action.status === "done" ? "planned" : "done";
      };
      for (const objective of draft.objectives) {
        for (const kr of objective.keyResults) {
          const action = kr.actions.find((item) => item.id === id);
          if (action) apply(action);
        }
      }
      const bau = draft.bau.find((item) => item.id === id);
      if (bau) apply(bau);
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
        status: "planned",
      });
    });
    select({ type: "action", id, objectiveId });
  };

  const addBau = () => {
    const id = crypto.randomUUID();
    const start = todayIso().startsWith(String(doc.year))
      ? todayIso()
      : `${doc.year}-01-05`;
    update((draft) => {
      draft.bau.push({
        id,
        title: "New business as usual item",
        start,
        end: addDays(start, 4),
        status: "planned",
      });
    });
    select({ type: "action", id });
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
        <div className="flex h-14 items-center gap-2 px-4">
          <div className="flex size-7 items-center justify-center rounded-[2px] bg-ink font-mono text-[14px] font-medium text-sheet">
            27
          </div>
          <span className="text-[16px] font-semibold tracking-[-0.01em]">Work 2027</span>
          <div className="ml-auto flex items-center gap-2.5">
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
            doc={doc}
            entries={entries}
            openAction={openAction}
            toggleAction={toggleAction}
            openMilestone={(milestone) => select({ type: "milestone", id: milestone.id })}
            toggleMilestone={toggleMilestone}
            openFixed={(fixed) => select({ type: "fixed", id: fixed.id })}
          />
        ) : null}
        {tab === "plan" ? (
          <PlanView
            doc={doc}
            entries={entries}
            openAction={openAction}
            toggleAction={toggleAction}
          />
        ) : null}
        {tab === "tree" ? (
          <TreeView
            doc={doc}
            entries={entries}
            openAction={openAction}
            toggleAction={toggleAction}
            onEditCompany={(companyId) => setEdit({ type: "company", companyId })}
            onAddCompany={addCompanyObjective}
            onEditObjective={(objectiveId) => setEdit({ type: "objective", objectiveId })}
            onAddObjective={addObjective}
            onEditKeyResult={(objectiveId, krId) =>
              setEdit({ type: "keyResult", objectiveId, krId })
            }
            onAddKeyResult={addKeyResult}
            onAddAction={addAction}
            onAddBau={addBau}
          />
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
        {tab === "okrs" ? (
          <OkrsView
            doc={doc}
            onEditCompany={(companyId) => setEdit({ type: "company", companyId })}
            onAddCompany={addCompanyObjective}
            onEditObjective={(objectiveId) => setEdit({ type: "objective", objectiveId })}
            onEditKeyResult={(objectiveId, krId) =>
              setEdit({ type: "keyResult", objectiveId, krId })
            }
            onAddKeyResult={addKeyResult}
            onAddObjective={addObjective}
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
            ["plan", "Plan", ListChecks],
            ["tree", "Tree", ListTree],
            ["dates", "Dates", CalendarDays],
            ["okrs", "OKRs", Target],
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
