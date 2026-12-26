"use client";

import { useMemo, useState } from "react";
import {
  ChevronDown,
  ChevronRight,
  ChevronsDownUp,
  ChevronsUpDown,
  Diamond,
  Flag,
  PanelLeftClose,
  Plus,
  Search,
  X,
} from "lucide-react";
import clsx from "clsx";
import { usePlan } from "@/lib/store";
import { COMPANY_COLORS, OBJECTIVE_COLORS, STATUS } from "@/lib/colors";
import { getCompanyGroups } from "@/lib/companies";
import { actionBounds, krCounts, krProgress, objectiveProgress } from "@/lib/rows";
import { formatRange, formatShort } from "@/lib/date";
import type { Selection } from "@/lib/types";
import { Progress } from "./ui";

function SectionHeader({
  label,
  count,
  collapsed,
  onToggle,
  action,
}: {
  label: string;
  count?: number;
  collapsed?: boolean;
  onToggle?: () => void;
  action?: React.ReactNode;
}) {
  return (
    <div className="flex items-center gap-1 px-2 pb-1 pt-4">
      {onToggle ? (
        <button
          type="button"
          onClick={onToggle}
          aria-label={collapsed ? `Expand ${label}` : `Collapse ${label}`}
          className="text-muted hover:text-ink"
        >
          {collapsed ? <ChevronRight size={12} /> : <ChevronDown size={12} />}
        </button>
      ) : (
        <span className="w-3" />
      )}
      <span className="text-[10.5px] font-medium tracking-[0.02em] text-muted">{label}</span>
      {typeof count === "number" ? (
        <span className="font-mono text-[10px] text-muted/70">{count}</span>
      ) : null}
      <span className="ml-auto">{action}</span>
    </div>
  );
}

function ActionRow({
  title,
  date,
  color,
  selected,
  indent,
  onClick,
}: {
  title: string;
  date: string;
  color: string;
  selected: boolean;
  indent: number;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={clsx(
        "flex w-full items-start gap-2 py-[5px] pr-2 text-left transition-colors",
        selected ? "bg-ink/[0.055]" : "hover:bg-ink/[0.025]",
      )}
      style={{ paddingLeft: 10 + indent * 12 }}
    >
      <span
        className="mt-[5px] inline-block size-[6px] shrink-0 rounded-full"
        style={{ backgroundColor: color }}
      />
      <span className="min-w-0 flex-1">
        <span className="block truncate text-[12px] leading-[1.35]">{title}</span>
        <span className="mt-0.5 block font-mono text-[9.5px] text-muted">{date}</span>
      </span>
    </button>
  );
}

export function Sidebar({
  onNavigate,
  onClose,
  onCollapse,
}: {
  onNavigate?: () => void;
  onClose?: () => void;
  onCollapse?: () => void;
}) {
  const doc = usePlan((state) => state.doc);
  const selection = usePlan((state) => state.selection);
  const select = usePlan((state) => state.select);
  const jumpTo = usePlan((state) => state.jumpTo);
  const collapsed = usePlan((state) => state.collapsed);
  const toggleCollapse = usePlan((state) => state.toggleCollapse);
  const setCollapsed = usePlan((state) => state.setCollapsed);
  const setView = usePlan((state) => state.setView);
  const update = usePlan((state) => state.update);

  const [query, setQuery] = useState("");
  const normalized = query.trim().toLowerCase();
  const collapsedSet = useMemo(() => new Set(collapsed), [collapsed]);
  const companyGroups = useMemo(() => getCompanyGroups(doc), [doc]);
  const treeKeys = useMemo(
    () =>
      doc.objectives.flatMap((objective) => [
        `obj:${objective.id}`,
        ...objective.keyResults.map((kr) => `kr:${kr.id}`),
      ]),
    [doc.objectives],
  );
  const anyTreeExpanded = treeKeys.some((key) => !collapsedSet.has(key));

  const totalProjectHours = Math.round(
    doc.settings.hoursPerWeek * doc.settings.weeksWorked * (1 - doc.settings.overheadPct / 100),
  );

  function open(selectionValue: Selection, date: string) {
    select(selectionValue);
    jumpTo(date, selectionValue);
    onNavigate?.();
  }

  const hits = useMemo(() => {
    if (!normalized) return [];
    const results: {
      key: string;
      title: string;
      date: string;
      selection: Selection;
      color: string;
    }[] = [];

    for (const objective of doc.objectives) {
      if (objective.title.toLowerCase().includes(normalized)) {
        const bounds = actionBounds(objective.keyResults.flatMap((kr) => kr.actions));
        results.push({
          key: `obj-${objective.id}`,
          title: objective.title,
          date: bounds?.start ?? `${doc.year}-01-01`,
          selection: { type: "action", id: objective.keyResults[0]?.actions[0]?.id ?? "" },
          color: OBJECTIVE_COLORS[objective.color].base,
        });
      }
      for (const kr of objective.keyResults) {
        for (const action of kr.actions) {
          if (action.title.toLowerCase().includes(normalized)) {
            results.push({
              key: `action-${action.id}`,
              title: action.title,
              date: formatRange(action.start, action.end),
              selection: { type: "action", id: action.id, objectiveId: objective.id },
              color: OBJECTIVE_COLORS[objective.color].base,
            });
          }
        }
      }
    }
    for (const action of doc.bau) {
      if (action.title.toLowerCase().includes(normalized)) {
        results.push({
          key: `bau-${action.id}`,
          title: action.title,
          date: formatRange(action.start, action.end),
          selection: { type: "action", id: action.id },
          color: "#6B726B",
        });
      }
    }
    for (const milestone of doc.milestones) {
      if (milestone.title.toLowerCase().includes(normalized)) {
        results.push({
          key: `ms-${milestone.id}`,
          title: milestone.title,
          date: formatShort(milestone.date),
          selection: { type: "milestone", id: milestone.id },
          color: "#15181A",
        });
      }
    }
    for (const fixed of doc.fixed) {
      if (fixed.title.toLowerCase().includes(normalized)) {
        results.push({
          key: `fixed-${fixed.id}`,
          title: fixed.title,
          date: formatRange(fixed.start, fixed.end),
          selection: { type: "fixed", id: fixed.id },
          color: "#8A8F88",
        });
      }
    }
    return results;
  }, [normalized, doc]);

  return (
    <aside className="flex h-full w-[278px] shrink-0 flex-col border-r border-rule bg-sheet">
      <div className="flex items-center gap-1.5 border-b border-rule p-2.5">
        <label className="relative block flex-1">
          <Search
            size={13}
            className="pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 text-muted"
          />
          <input
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Find an initiative"
            className="h-8 w-full rounded-[2px] border border-rule bg-paper/50 pl-8 pr-2 text-[12px] placeholder:text-muted/70 focus:border-ink/30 focus:bg-sheet focus:outline-none"
          />
        </label>
        {onClose ? (
          <button
            type="button"
            onClick={onClose}
            aria-label="Close navigation"
            className="flex size-8 shrink-0 items-center justify-center rounded-[2px] border border-rule bg-paper/50 text-muted hover:border-ink/25 hover:text-ink"
          >
            <X size={14} />
          </button>
        ) : null}
        {onCollapse ? (
          <button
            type="button"
            onClick={onCollapse}
            aria-label="Collapse sidebar"
            title="Collapse sidebar"
            className="flex size-8 shrink-0 items-center justify-center rounded-[2px] border border-rule bg-paper/50 text-muted hover:border-ink/25 hover:text-ink"
          >
            <PanelLeftClose size={14} />
          </button>
        ) : null}
      </div>

      <div className="flex-1 overflow-y-auto pb-6">
        {normalized ? (
          <div className="pt-2">
            <SectionHeader label={`Results · ${hits.length}`} />
            {hits.length === 0 ? (
              <p className="px-4 py-3 text-[12px] text-muted">Nothing matches “{query}”.</p>
            ) : (
              <div className="px-1">
                {hits.map((hit) => (
                  <button
                    key={hit.key}
                    type="button"
                    disabled={!hit.selection.id}
                    onClick={() => {
                      if (!hit.selection.id) return;
                      open(hit.selection, hit.date);
                      setQuery("");
                    }}
                    className="flex w-full items-start gap-2 px-2 py-[6px] text-left hover:bg-ink/[0.03]"
                  >
                    <span
                      className="mt-[5px] inline-block size-[6px] shrink-0 rounded-full"
                      style={{ backgroundColor: hit.color }}
                    />
                    <span className="min-w-0">
                      <span className="block truncate text-[12px]">{hit.title}</span>
                      <span className="block font-mono text-[9.5px] text-muted">{hit.date}</span>
                    </span>
                  </button>
                ))}
              </div>
            )}
          </div>
        ) : (
          <>
            <SectionHeader
              label="Objectives"
              count={doc.objectives.length}
              action={
                <span className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() => setCollapsed(anyTreeExpanded ? treeKeys : [])}
                    className="text-muted hover:text-ink"
                    aria-label={anyTreeExpanded ? "Collapse all objectives" : "Expand all objectives"}
                    title={anyTreeExpanded ? "Collapse all" : "Expand all"}
                  >
                    {anyTreeExpanded ? <ChevronsDownUp size={13} /> : <ChevronsUpDown size={13} />}
                  </button>
                  <button
                    type="button"
                    onClick={() => setView("okrs")}
                    className="text-muted hover:text-ink"
                    aria-label="Manage objectives"
                  >
                    <Plus size={13} />
                  </button>
                </span>
              }
            />

            {doc.objectives.length === 0 ? (
              <div className="mx-3 mt-1 border border-dashed border-rule px-3 py-3">
                <p className="text-[11.5px] leading-relaxed text-muted">
                  Objectives land here in January. The setup work is on the timeline.
                </p>
                <button
                  type="button"
                  onClick={() => setView("okrs")}
                  className="mt-2 text-[11.5px] font-medium text-ink underline decoration-rule underline-offset-4 hover:decoration-ink"
                >
                  Go to OKRs
                </button>
              </div>
            ) : null}

            {companyGroups.map(({ company, objectives }) => {
              const companyPalette = COMPANY_COLORS[company.color];
              return (
                <div key={company.id} className="mt-3">
                  <div
                    className="mx-2 flex items-center gap-2 border-l-[4px] px-2 py-1.5"
                    style={{
                      borderColor: companyPalette.base,
                      backgroundColor: companyPalette.soft,
                    }}
                  >
                    <div className="min-w-0">
                      <div className="font-mono text-[8px] text-muted">company objective</div>
                      <div
                        className="truncate text-[11px] font-semibold"
                        style={{ color: companyPalette.deep }}
                      >
                        {company.title}
                      </div>
                    </div>
                    <span className="ml-auto font-mono text-[9px] text-muted">
                      {objectives.length}
                    </span>
                  </div>
                  {objectives.length === 0 ? (
                    <p className="px-3 py-2 text-[10.5px] text-muted">No team objectives.</p>
                  ) : (
                    objectives.map((objective) => {
                const objectiveKey = `obj:${objective.id}`;
                const objCollapsed = collapsedSet.has(objectiveKey);
                const palette = OBJECTIVE_COLORS[objective.color];
                const progress = objectiveProgress(objective);
                const bounds = actionBounds(objective.keyResults.flatMap((kr) => kr.actions));
                return (
                  <div key={objective.id} className="mt-1">
                    <div
                      className="group flex items-start gap-1.5 px-2 py-1.5"
                      style={{ borderLeft: `3px solid ${palette.base}` }}
                    >
                      <button
                        type="button"
                        onClick={() => toggleCollapse(objectiveKey)}
                        className="mt-[2px] text-muted hover:text-ink"
                        aria-label={objCollapsed ? "Expand objective" : "Collapse objective"}
                      >
                        {objCollapsed ? <ChevronRight size={13} /> : <ChevronDown size={13} />}
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          if (bounds) jumpTo(bounds.start);
                          setView("okrs");
                        }}
                        className="min-w-0 flex-1 text-left"
                      >
                        <span className="block text-[12.5px] font-medium leading-snug">
                          {objective.title || "Untitled objective"}
                        </span>
                        <span className="mt-1 flex items-center gap-2">
                          <Progress value={progress} color={palette.base} className="max-w-[112px]" />
                          <span className="font-mono text-[9.5px] text-muted">
                            {Math.round(progress)}%
                          </span>
                        </span>
                      </button>
                    </div>

                    {!objCollapsed
                      ? objective.keyResults.map((kr) => {
                          const krKey = `kr:${kr.id}`;
                          const krCollapsed = collapsedSet.has(krKey);
                          const value = krProgress(kr);
                          return (
                            <div key={kr.id}>
                              <div className="flex items-start gap-1.5 py-1 pl-5 pr-2">
                                <button
                                  type="button"
                                  onClick={() => toggleCollapse(krKey)}
                                  className="mt-[2px] text-muted hover:text-ink"
                                  aria-label={krCollapsed ? "Expand key result" : "Collapse key result"}
                                >
                                  {krCollapsed ? (
                                    <ChevronRight size={12} />
                                  ) : (
                                    <ChevronDown size={12} />
                                  )}
                                </button>
                                <button
                                  type="button"
                                  onClick={() => {
                                    jumpTo(kr.actions[0]?.start ?? kr.due);
                                    setView("okrs");
                                  }}
                                  className="min-w-0 flex-1 text-left"
                                >
                                  <span className="block text-[11.5px] leading-snug text-ink/90">
                                    {kr.title || "Untitled key result"}
                                  </span>
                                  <span className="font-mono text-[9px] text-muted">
                                    {krCounts(kr).done}/{krCounts(kr).total} initiatives · {Math.round(value)}%
                                  </span>
                                </button>
                              </div>
                              {!krCollapsed
                                ? kr.actions.map((action) => (
                                    <ActionRow
                                      key={action.id}
                                      title={action.title}
                                      date={formatRange(action.start, action.end)}
                                      color={STATUS[action.status].color}
                                      indent={3}
                                      selected={
                                        selection?.type === "action" && selection.id === action.id
                                      }
                                      onClick={() =>
                                        open(
                                          {
                                            type: "action",
                                            id: action.id,
                                            objectiveId: objective.id,
                                          },
                                          action.start,
                                        )
                                      }
                                    />
                                  ))
                                : null}
                            </div>
                          );
                        })
                      : null}
                  </div>
                );
                    })
                  )}
                </div>
              );
            })}

            <SectionHeader
              label="Business as usual"
              count={doc.bau.length}
              collapsed={collapsedSet.has("section:bau")}
              onToggle={() => toggleCollapse("section:bau")}
            />
            {!collapsedSet.has("section:bau")
              ? doc.bau.map((action) => (
                  <ActionRow
                    key={action.id}
                    title={action.title}
                    date={formatRange(action.start, action.end)}
                    color={STATUS[action.status].color}
                    indent={1}
                    selected={selection?.type === "action" && selection.id === action.id}
                    onClick={() =>
                      open({ type: "action", id: action.id }, action.start)
                    }
                  />
                ))
              : null}

            <SectionHeader
              label="Milestones"
              count={doc.milestones.length}
              collapsed={collapsedSet.has("section:milestones")}
              onToggle={() => toggleCollapse("section:milestones")}
            />
            {!collapsedSet.has("section:milestones")
              ? doc.milestones.map((milestone) => (
                  <div
                    key={milestone.id}
                    className={clsx(
                      "flex items-start gap-2 py-[5px] pl-3 pr-2",
                      selection?.type === "milestone" && selection.id === milestone.id
                        ? "bg-ink/[0.055]"
                        : "hover:bg-ink/[0.025]",
                    )}
                  >
                    <button
                      type="button"
                      aria-label={milestone.done ? "Mark not done" : "Mark done"}
                      onClick={() =>
                        update((draft) => {
                          const item = draft.milestones.find((m) => m.id === milestone.id);
                          if (item) item.done = !item.done;
                        })
                      }
                      className={clsx(
                        "mt-[3px] flex size-[11px] shrink-0 items-center justify-center rounded-[1px] border",
                        milestone.done
                          ? "border-ink bg-ink text-sheet"
                          : "border-rule bg-sheet hover:border-ink/50",
                      )}
                    >
                      {milestone.done ? <span className="text-[8px] leading-none">✓</span> : null}
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        open({ type: "milestone", id: milestone.id }, milestone.date)
                      }
                      className="min-w-0 flex-1 text-left"
                    >
                      <span
                        className={clsx(
                          "block text-[12px] leading-snug",
                          milestone.done && "done-strike text-muted",
                        )}
                      >
                        {milestone.title}
                      </span>
                      <span className="font-mono text-[9.5px] text-muted">
                        {formatShort(milestone.date)}
                      </span>
                    </button>
                  </div>
                ))
              : null}

            <SectionHeader
              label="Fixed dates"
              count={doc.fixed.length}
              collapsed={collapsedSet.has("section:fixed")}
              onToggle={() => toggleCollapse("section:fixed")}
            />
            {!collapsedSet.has("section:fixed")
              ? doc.fixed.map((fixed) => (
                  <button
                    key={fixed.id}
                    type="button"
                    onClick={() => open({ type: "fixed", id: fixed.id }, fixed.start)}
                    className={clsx(
                      "flex w-full items-start gap-2 py-[5px] pl-3 pr-2 text-left",
                      selection?.type === "fixed" && selection.id === fixed.id
                        ? "bg-ink/[0.055]"
                        : "hover:bg-ink/[0.025]",
                    )}
                  >
                    <Diamond size={9} className="mt-[4px] shrink-0 text-muted" />
                    <span className="min-w-0">
                      <span className="block truncate text-[12px]">{fixed.title}</span>
                      <span className="block font-mono text-[9.5px] text-muted">
                        {formatRange(fixed.start, fixed.end)}
                      </span>
                    </span>
                  </button>
                ))
              : null}
          </>
        )}
      </div>

      <button
        type="button"
        onClick={() => setView("capacity")}
        className="border-t border-rule px-3 py-3 text-left transition-colors hover:bg-paper/70"
      >
        <span className="flex items-center gap-1.5 text-[10.5px] font-medium tracking-[0.02em] text-muted">
          <Flag size={11} /> Capacity
        </span>
        <span className="mt-1 flex items-baseline justify-between">
          <span className="font-mono text-[15px] tracking-[-0.02em]">
            {totalProjectHours.toLocaleString()} h
          </span>
          <span className="font-mono text-[9.5px] text-muted">
            {doc.settings.hoursPerWeek} h/wk · {doc.settings.overheadPct}% overhead
          </span>
        </span>
      </button>
    </aside>
  );
}
