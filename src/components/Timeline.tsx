"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  Check,
  ChevronDown,
  ChevronRight,
  Maximize2,
  Minus,
  Plus,
  TriangleAlert,
} from "lucide-react";
import clsx from "clsx";
import { usePlan } from "@/lib/store";
import { COMPANY_COLORS } from "@/lib/colors";
import { objectivePalette } from "@/lib/companies";
import { canEditDepartment, filterDocByDepartment } from "@/lib/departments";
import { buildRows, krCounts, krProgress, objectiveBounds, objectiveProgress } from "@/lib/rows";
import {
  clamp,
  dayDiff,
  daysInclusive,
  formatRange,
  iso,
  ms,
  monthBoundaries,
  todayIso,
  weekday,
} from "@/lib/date";
import type { Action, FixedDate, Milestone } from "@/lib/types";
import { IconButton, Progress } from "./ui";

const LABEL_WIDTH = 252;
const HEADER_HEIGHT = 62;
const MIN_PX = 1.05;
const MAX_PX = 140;

const FIXED_KIND: Record<FixedDate["kind"], { label: string; color: string; soft: string }> = {
  event: { label: "Event", color: "#53666E", soft: "#E2E8EA" },
  factory: { label: "Factory", color: "#A07329", soft: "#F1E7D2" },
  holiday: { label: "Holiday", color: "#7A4E63", soft: "#EDE2E8" },
  review: { label: "Review", color: "#3E5C76", soft: "#E3EAF0" },
};

function statusStyles(status: Action["status"], base: string, soft: string) {
  if (status === "implemented") {
    return { background: "#EEEFEA", border: "#C9CDC3", color: "#6B726B" };
  }
  if (status === "review") {
    return { background: "#F0E4EA", border: "#7A4E63", color: "#4C2F3D" };
  }
  if (status === "in-progress") {
    return { background: base, border: base, color: "#FCFCF9" };
  }
  return { background: soft, border: base, color: base };
}

function StatusMark({ status, size = 10 }: { status: Action["status"]; size?: number }) {
  if (status === "implemented") {
    return (
      <span
        className="inline-flex shrink-0 items-center justify-center rounded-[1px] border border-current"
        style={{ width: size, height: size }}
      >
        <Check size={size - 3} strokeWidth={3} />
      </span>
    );
  }
  if (status === "review") {
    return <TriangleAlert size={size} className="shrink-0" />;
  }
  return (
    <span
      className={clsx(
        "inline-block shrink-0 rounded-full border",
        status === "in-progress" && "bg-current",
      )}
      style={{ width: size - 2, height: size - 2 }}
    />
  );
}

function clampRange(startDay: number, endDay: number, totalDays: number, minLength = 0) {
  const length = Math.max(minLength, endDay - startDay);
  let start = clamp(startDay, 0, totalDays - 1 - length);
  let end = start + length;
  if (end > totalDays - 1) {
    end = totalDays - 1;
    start = Math.max(0, end - length);
  }
  return { start, end };
}

function DraggableBar({
  start,
  end,
  px,
  totalDays,
  yearStart,
  selected,
  tone,
  status,
  label,
  meta,
  canResize = true,
  preferSolid = false,
  onSelect,
  onChange,
}: {
  start: string;
  end: string;
  px: number;
  totalDays: number;
  yearStart: string;
  selected: boolean;
  tone: { background: string; border: string; color: string };
  status: Action["status"];
  label: string;
  meta: string;
  canResize?: boolean;
  preferSolid?: boolean;
  onSelect: () => void;
  onChange: (start: string, end: string) => void;
}) {
  const [drag, setDrag] = useState<{
    mode: "move" | "start" | "end";
    originX: number;
    startDay: number;
    endDay: number;
    active: boolean;
  } | null>(null);
  const [preview, setPreview] = useState<{ start: number; end: number } | null>(null);
  const movedRef = useRef(false);

  const originStart = dayDiff(start, yearStart);
  const originEnd = dayDiff(end, yearStart);
  const shown = preview ?? { start: originStart, end: originEnd };
  const left = shown.start * px;
  const width = Math.max(7, (shown.end - shown.start + 1) * px);
  const compact = width < 30;
  const tall = compact ? 10 : 24;
  const top = compact ? 12 : 5;
  const dashed = !preferSolid && Boolean(drag?.active);

  const onPointerDown = (event: React.PointerEvent<HTMLDivElement>) => {
    if (event.button !== 0) return;
    event.stopPropagation();
    const rect = event.currentTarget.getBoundingClientRect();
    const offset = event.clientX - rect.left;
    let mode: "move" | "start" | "end" = "move";
    if (canResize && width > 26) {
      if (offset < 7) mode = "start";
      else if (offset > width - 7) mode = "end";
    }
    movedRef.current = false;
    event.currentTarget.setPointerCapture(event.pointerId);
    setDrag({ mode, originX: event.clientX, startDay: originStart, endDay: originEnd, active: false });
  };

  const onPointerMove = (event: React.PointerEvent<HTMLDivElement>) => {
    if (!drag) return;
    const dx = event.clientX - drag.originX;
    if (!drag.active && Math.abs(dx) < 3) return;
    if (!drag.active) {
      movedRef.current = true;
      setDrag({ ...drag, active: true });
    }
    const days = Math.round(dx / px);
    let nextStart = drag.startDay;
    let nextEnd = drag.endDay;
    if (drag.mode === "move") {
      const length = drag.endDay - drag.startDay;
      const clamped = clampRange(drag.startDay + days, drag.startDay + days + length, totalDays);
      nextStart = clamped.start;
      nextEnd = clamped.end;
    } else if (drag.mode === "start") {
      nextStart = clamp(drag.startDay + days, 0, drag.endDay);
      nextEnd = drag.endDay;
    } else {
      nextStart = drag.startDay;
      nextEnd = clamp(drag.endDay + days, drag.startDay, totalDays - 1);
    }
    setPreview({ start: nextStart, end: nextEnd });
  };

  const finish = (event: React.PointerEvent<HTMLDivElement>) => {
    if (event.currentTarget.hasPointerCapture(event.pointerId)) {
      event.currentTarget.releasePointerCapture(event.pointerId);
    }
    if (drag?.active && preview) {
      const nextStart = iso(ms(yearStart) + preview.start * 86_400_000);
      const nextEnd = iso(ms(yearStart) + preview.end * 86_400_000);
      if (nextStart !== start || nextEnd !== end) onChange(nextStart, nextEnd);
    } else if (!movedRef.current) {
      onSelect();
    }
    setDrag(null);
    setPreview(null);
    movedRef.current = false;
  };

  return (
    <div
      data-nopan
      role="button"
      tabIndex={0}
      aria-label={`${label}, ${meta}`}
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={finish}
      onPointerCancel={finish}
      onKeyDown={(event) => {
        if (event.key === "Enter" || event.key === " ") {
          event.preventDefault();
          onSelect();
        }
      }}
      className={clsx(
        "group absolute flex cursor-grab items-center gap-1.5 overflow-visible rounded-[2px] border text-left transition-shadow focus:outline-none",
        !compact && "px-1.5",
        drag?.active && "cursor-grabbing opacity-80 shadow-[0_4px_14px_rgba(21,24,26,0.12)]",
        selected && "ring-2 ring-ink/70 ring-offset-1 ring-offset-sheet",
      )}
      style={{
        left,
        width,
        top,
        height: tall,
        ...tone,
        ...(compact
          ? { background: tone.border, borderColor: tone.border, color: "#FCFCF9" }
          : null),
        borderColor: selected ? "#15181A" : tone.border,
        borderStyle: dashed ? "dashed" : "solid",
      }}
      title={`${label} · ${meta}`}
    >
      {compact ? null : (
        <>
          <span className="flex min-w-0 items-center gap-1">
            {width > 20 ? <StatusMark status={status} /> : null}
            {width >= 76 ? (
              <span
                className={clsx(
                  "truncate text-[11px] font-medium leading-none",
                  status === "implemented" && "done-strike",
                )}
              >
                {label}
              </span>
            ) : null}
          </span>
          {width > 150 ? (
            <span className="ml-auto hidden shrink-0 font-mono text-[9px] opacity-70 xl:inline">
              {meta}
            </span>
          ) : null}
          {width < 76 && px >= 5 ? (
            <span
              className={clsx(
                "pointer-events-none absolute top-1/2 -translate-y-1/2 whitespace-nowrap text-[10.5px] font-medium text-ink/75",
                status === "implemented" && "done-strike text-muted",
              )}
              style={{ left: width + 7, whiteSpace: "nowrap", width: "max-content", maxWidth: 240 }}
            >
              {label}
            </span>
          ) : null}
        </>
      )}
      {canResize && width > 18 ? (
        <>
          <span className="absolute inset-y-0 left-0 w-1 cursor-ew-resize bg-current opacity-0 group-hover:opacity-20" />
          <span className="absolute inset-y-0 right-0 w-1 cursor-ew-resize bg-current opacity-0 group-hover:opacity-20" />
        </>
      ) : null}
    </div>
  );
}

function MilestoneMarker({
  milestone,
  px,
  yearStart,
  selected,
  maxWidth,
  onSelect,
  onMove,
}: {
  milestone: Milestone;
  px: number;
  yearStart: string;
  selected: boolean;
  maxWidth: number;
  onSelect: () => void;
  onMove: (date: string) => void;
}) {
  const [drag, setDrag] = useState<{ originX: number; day: number; active: boolean } | null>(null);
  const [previewDay, setPreviewDay] = useState<number | null>(null);
  const moved = useRef(false);
  const day = previewDay ?? dayDiff(milestone.date, yearStart);
  const left = day * px;

  return (
    <div
      data-nopan
      role="button"
      tabIndex={0}
      aria-label={`Milestone ${milestone.title} on ${milestone.date}`}
      onPointerDown={(event) => {
        if (event.button !== 0) return;
        event.stopPropagation();
        moved.current = false;
        event.currentTarget.setPointerCapture(event.pointerId);
        setDrag({ originX: event.clientX, day, active: false });
      }}
      onPointerMove={(event) => {
        if (!drag) return;
        const dx = event.clientX - drag.originX;
        if (!drag.active && Math.abs(dx) < 3) return;
        moved.current = true;
        setDrag({ ...drag, active: true });
        setPreviewDay(clamp(drag.day + Math.round(dx / px), 0, 364));
      }}
      onPointerUp={(event) => {
        if (event.currentTarget.hasPointerCapture(event.pointerId)) {
          event.currentTarget.releasePointerCapture(event.pointerId);
        }
        if (drag?.active && previewDay !== null) {
          const next = iso(ms(yearStart) + previewDay * 86_400_000);
          if (next !== milestone.date) onMove(next);
        } else if (!moved.current) {
          onSelect();
        }
        setDrag(null);
        setPreviewDay(null);
        moved.current = false;
      }}
      onKeyDown={(event) => {
        if (event.key === "Enter" || event.key === " ") {
          event.preventDefault();
          onSelect();
        }
      }}
      className={clsx(
        "absolute top-6 flex cursor-grab items-center gap-2 overflow-hidden rounded-[1px] py-0.5 pr-1 focus:outline-none",
        selected && "bg-ink/6",
      )}
      style={{ left: left - 5, maxWidth: Math.max(14, maxWidth) }}
      title={`${milestone.title} · ${milestone.date}`}
    >
      <span
        className={clsx(
          "size-[10px] shrink-0 rotate-45 border",
          milestone.done ? "border-ink bg-ink" : "border-ink bg-sheet",
        )}
      />
      {maxWidth > 56 ? (
        <span
          className={clsx(
            "min-w-0 truncate text-[10.5px] font-medium",
            milestone.done && "done-strike text-muted",
          )}
        >
          {milestone.title}
        </span>
      ) : null}
    </div>
  );
}

export function Timeline() {
  const storedDoc = usePlan((state) => state.doc);
  const activeDepartment = usePlan((state) => state.activeDepartment);
  const doc = useMemo(
    () => filterDocByDepartment(storedDoc, activeDepartment),
    [storedDoc, activeDepartment],
  );
  const selection = usePlan((state) => state.selection);
  const role = usePlan((state) => state.role);
  const select = usePlan((state) => state.select);
  const update = usePlan((state) => state.update);
  const collapsed = usePlan((state) => state.collapsed);
  const toggleCollapse = usePlan((state) => state.toggleCollapse);
  const sidebarCollapsed = usePlan((state) => state.sidebarCollapsed);
  const zoomRequest = usePlan((state) => state.zoomRequest);
  const clearZoomRequest = usePlan((state) => state.clearZoomRequest);
  const scrollTarget = usePlan((state) => state.scrollTarget);
  const clearScrollTarget = usePlan((state) => state.clearScrollTarget);

  const scrollRef = useRef<HTMLDivElement>(null);
  const [px, setPx] = useState(3);
  const [viewport, setViewport] = useState(0);
  const [hovered, setHovered] = useState<string | null>(null);
  const pxRef = useRef(px);
  const userZoomed = useRef(false);

  useEffect(() => {
    pxRef.current = px;
  }, [px]);

  const yearStart = `${doc.year}-01-01`;
  const totalDays = dayDiff(`${doc.year}-12-31`, yearStart) + 1;
  const contentWidth = totalDays * px;
  const today = todayIso();
  const todayDay = dayDiff(today, yearStart);
  const todayVisible = todayDay >= 0 && todayDay < totalDays;
  const months = useMemo(() => monthBoundaries(doc.year), [doc.year]);
  const rows = useMemo(() => buildRows(doc, new Set(collapsed)), [doc, collapsed]);
  const totalHeight = rows.reduce((sum, row) => sum + row.height, 0);

  useEffect(() => {
    const element = scrollRef.current;
    if (!element) return;
    setViewport(element.clientWidth);
    const observer = new ResizeObserver((entries) => {
      const entry = entries[0];
      if (!entry) return;
      setViewport(entry.contentRect.width);
    });
    observer.observe(element);
    return () => observer.disconnect();
  }, [totalDays]);

  const fit = useCallback(() => {
    const element = scrollRef.current;
    if (!element) return 3;
    return clamp((element.clientWidth - LABEL_WIDTH - 20) / totalDays, MIN_PX, MAX_PX);
  }, [totalDays]);

  const zoomTo = useCallback(
    (next: number, anchorClientX?: number) => {
      const element = scrollRef.current;
      if (!element) return;
      const clamped = clamp(next, MIN_PX, MAX_PX);
      userZoomed.current = true;
      const rect = element.getBoundingClientRect();
      const anchorX =
        anchorClientX !== undefined ? anchorClientX - rect.left : Math.min(element.clientWidth, LABEL_WIDTH) / 2;
      const dayAt = (element.scrollLeft + anchorX - LABEL_WIDTH) / pxRef.current;
      setPx(clamped);
      window.requestAnimationFrame(() => {
        element.scrollLeft = LABEL_WIDTH + dayAt * clamped - anchorX;
      });
    },
    [],
  );

  useEffect(() => {
    const element = scrollRef.current;
    if (!element) return;
    setPx(clamp((element.clientWidth - LABEL_WIDTH - 20) / totalDays, MIN_PX, MAX_PX));
    userZoomed.current = false;
  }, [totalDays]);

  // When the sidebar opens or closes, keep the year fitted if the user has not
  // zoomed manually.
  useEffect(() => {
    if (userZoomed.current) return;
    const frame = window.requestAnimationFrame(() => {
      const element = scrollRef.current;
      if (!element) return;
      setPx(clamp((element.clientWidth - LABEL_WIDTH - 20) / totalDays, MIN_PX, MAX_PX));
    });
    return () => window.cancelAnimationFrame(frame);
  }, [sidebarCollapsed, totalDays]);

  useEffect(() => {
    const element = scrollRef.current;
    if (!element) return;
    const onWheel = (event: WheelEvent) => {
      if (event.altKey) return;
      event.preventDefault();
      if (event.shiftKey) {
        element.scrollLeft += event.deltaY;
        return;
      }
      const factor = Math.exp(-event.deltaY * (event.ctrlKey ? 0.004 : 0.0018));
      zoomTo(pxRef.current * factor, event.clientX);
    };
    element.addEventListener("wheel", onWheel, { passive: false });
    return () => element.removeEventListener("wheel", onWheel);
  }, [zoomTo]);

  useEffect(() => {
    if (!zoomRequest) return;
    const element = scrollRef.current;
    if (!element) return;
    const viewport = element.clientWidth - LABEL_WIDTH;
    let next = pxRef.current;
    switch (zoomRequest.preset) {
      case "in":
        next = pxRef.current * 1.4;
        break;
      case "out":
        next = pxRef.current / 1.4;
        break;
      case "quarter":
        next = viewport / 91;
        break;
      case "month":
        next = viewport / 31;
        break;
      case "week":
        next = viewport / 7;
        break;
      default:
        next = fit();
    }
    next = clamp(next, MIN_PX, MAX_PX);
    userZoomed.current = !["year", "fit"].includes(zoomRequest.preset);
    setPx(next);
    if (["year", "quarter", "month", "week", "fit"].includes(zoomRequest.preset)) {
      element.scrollLeft = 0;
      element.scrollTop = 0;
    }
    clearZoomRequest();
  }, [zoomRequest, fit, clearZoomRequest]);

  useEffect(() => {
    if (!scrollTarget) return;
    const element = scrollRef.current;
    if (!element) return;
    const day = dayDiff(scrollTarget, yearStart);
    const x = LABEL_WIDTH + day * px;
    element.scrollTo({ left: Math.max(0, x - (element.clientWidth - LABEL_WIDTH) * 0.35), behavior: "smooth" });
    clearScrollTarget();
  }, [scrollTarget, px, yearStart, clearScrollTarget]);

  useEffect(() => {
    if (!selection) return;
    const id = selection.id;
    if (!id) return;
    const element = document.querySelector(`[data-row-key="action:${id}"]`);
    if (element) element.scrollIntoView({ block: "nearest", behavior: "smooth" });
  }, [selection]);

  const pan = useRef<{ x: number; y: number; left: number; top: number; active: boolean } | null>(null);

  const onPointerDown = (event: React.PointerEvent<HTMLDivElement>) => {
    if (event.button !== 0) return;
    if ((event.target as HTMLElement).closest("[data-nopan]")) return;
    const element = scrollRef.current;
    if (!element) return;
    pan.current = {
      x: event.clientX,
      y: event.clientY,
      left: element.scrollLeft,
      top: element.scrollTop,
      active: false,
    };
  };

  const onPointerMove = (event: React.PointerEvent<HTMLDivElement>) => {
    if (!pan.current || !scrollRef.current) return;
    const dx = event.clientX - pan.current.x;
    const dy = event.clientY - pan.current.y;
    if (!pan.current.active && Math.abs(dx) + Math.abs(dy) < 4) return;
    pan.current.active = true;
    scrollRef.current.scrollLeft = pan.current.left - dx;
    scrollRef.current.scrollTop = pan.current.top - dy;
  };

  const endPan = () => {
    pan.current = null;
  };

  const visibleDays = viewport > 0 ? (viewport - LABEL_WIDTH) / px : totalDays;
  const scaleLabel =
    visibleDays > 300 ? "Year" : visibleDays > 70 ? "Quarter" : visibleDays > 18 ? "Month" : "Week";

  return (
    <div className="relative flex h-full min-w-0 flex-col">
      <div
        ref={scrollRef}
        className="timeline-scroll relative flex-1 overflow-auto bg-paper"
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={endPan}
        onPointerLeave={endPan}
        style={{ cursor: "grab" }}
      >
        <div className="relative" style={{ width: LABEL_WIDTH + contentWidth }}>
          {/* Header */}
          <div
            className="sticky top-0 z-40 flex border-b border-ink/20 bg-sheet"
            style={{ height: HEADER_HEIGHT }}
          >
            <div
              className="sticky left-0 z-50 flex shrink-0 flex-col justify-end border-r border-rule bg-sheet px-3 pb-2"
              style={{ width: LABEL_WIDTH }}
            >
              <span className="font-mono text-[9.5px] text-muted">annual plan</span>
              <span className="text-[19px] font-semibold leading-none tracking-[-0.03em]">
                {doc.year}
              </span>
            </div>

            <div className="relative shrink-0" style={{ width: contentWidth }}>
              {[
                { start: 0, end: 90, label: "Q1", months: "Jan – Mar" },
                { start: 90, end: 181, label: "Q2", months: "Apr – Jun" },
                { start: 181, end: 273, label: "Q3", months: "Jul – Sep" },
                { start: 273, end: 365, label: "Q4", months: "Oct – Dec" },
              ].map((quarter) => (
                <div
                  key={quarter.label}
                  className="absolute top-0 flex h-[22px] items-center gap-1.5 overflow-hidden border-l border-ink/15 px-1.5"
                  style={{ left: quarter.start * px, width: (quarter.end - quarter.start) * px }}
                >
                  <span className="font-mono text-[10px] font-medium">{quarter.label}</span>
                  {(quarter.end - quarter.start) * px > 90 ? (
                    <span className="font-mono text-[9px] text-muted">{quarter.months}</span>
                  ) : null}
                </div>
              ))}

              {months.map((month) => {
                const startDay = dayDiff(month.start, yearStart);
                const width = daysInclusive(month.start, month.end) * px;
                return (
                  <div
                    key={month.start}
                    className="absolute top-[22px] flex h-[18px] items-center overflow-hidden border-l border-rule px-1.5"
                    style={{ left: startDay * px, width }}
                  >
                    <span className="truncate text-[10px] font-medium text-muted">{month.label}</span>
                  </div>
                );
              })}

              {px >= 16
                ? Array.from({ length: totalDays }, (_, index) => {
                    const date = iso(ms(yearStart) + index * 86_400_000);
                    const weekend = weekday(date) === 0 || weekday(date) === 6;
                    const dayNumber = Number(date.slice(8, 10));
                    return (
                      <span
                        key={date}
                        className={clsx(
                          "absolute top-[41px] text-center font-mono text-[9px]",
                          weekend ? "text-muted/50" : "text-muted/80",
                        )}
                        style={{ left: index * px, width: px }}
                      >
                        {px >= 22 || dayNumber % 2 === 1 ? dayNumber : ""}
                      </span>
                    );
                  })
                : null}
            </div>
          </div>

          {/* Rows */}
          <div className="relative" style={{ height: totalHeight }}>
            <div
              className="pointer-events-none absolute bottom-0 top-0 z-0"
              style={{ left: LABEL_WIDTH, width: contentWidth }}
            >
              {px >= 4
                ? Array.from({ length: totalDays }, (_, index) => {
                    const date = iso(ms(yearStart) + index * 86_400_000);
                    const weekend = weekday(date) === 0 || weekday(date) === 6;
                    if (!weekend) return null;
                    return (
                      <span
                        key={`w-${date}`}
                        className="absolute bottom-0 top-0 bg-ink/[0.025]"
                        style={{ left: index * px, width: px }}
                      />
                    );
                  })
                : null}

              {px >= 26
                ? Array.from({ length: totalDays }, (_, index) => (
                    <span
                      key={`d-${index}`}
                      className="absolute bottom-0 top-0 bg-ink/[0.028]"
                      style={{ left: index * px, width: 1 }}
                    />
                  ))
                : null}

              {months.map((month) => {
                const startDay = dayDiff(month.start, yearStart);
                return (
                  <span
                    key={`m-${month.start}`}
                    className="absolute bottom-0 top-0 bg-ink/[0.09]"
                    style={{ left: startDay * px, width: 1 }}
                  />
                );
              })}

              {[90, 181, 273].map((day) => (
                <span
                  key={`q-${day}`}
                  className="absolute bottom-0 top-0 bg-ink/20"
                  style={{ left: day * px, width: 1 }}
                />
              ))}

              {todayVisible ? (
                <span
                  className="absolute bottom-0 top-0 z-10 bg-accent"
                  style={{ left: todayDay * px, width: 1 }}
                >
                  <span className="absolute -top-0 left-0 -translate-x-1/2 bg-accent px-1 py-[1px] font-mono text-[8.5px] text-sheet">
                    today
                  </span>
                </span>
              ) : null}
            </div>

            {rows.map((row) => {
              const isHovered = hovered === row.key;
              if (row.kind === "milestones") {
                return (
                  <div
                    key={row.key}
                    className="relative flex border-b border-rule/60"
                    style={{ height: row.height }}
                  >
                    <div
                      className="sticky left-0 z-20 flex shrink-0 items-center gap-2 border-r border-rule bg-sheet px-3"
                      style={{ width: LABEL_WIDTH }}
                    >
                      <span className="font-mono text-[9.5px] text-muted">milestones</span>
                      <span className="ml-auto font-mono text-[10px] text-muted">
                        {row.milestones.length}
                      </span>
                    </div>
                    <div className="relative shrink-0" style={{ width: contentWidth }}>
                      {row.milestones.map((milestone, index) => {
                        const startX = dayDiff(milestone.date, yearStart) * px;
                        const next = row.milestones[index + 1];
                        const nextX = next ? dayDiff(next.date, yearStart) * px : contentWidth;
                        return (
                          <MilestoneMarker
                            key={milestone.id}
                            milestone={milestone}
                            px={px}
                            yearStart={yearStart}
                            maxWidth={Math.max(14, nextX - startX - 12)}
                            selected={
                              selection?.type === "milestone" && selection.id === milestone.id
                            }
                            onSelect={() => select({ type: "milestone", id: milestone.id })}
                            onMove={(date) =>
                              update((draft) => {
                                const item = draft.milestones.find((m) => m.id === milestone.id);
                                if (item) item.date = date;
                              })
                            }
                          />
                        );
                      })}
                      {row.milestones.length === 0 ? (
                        <span className="absolute left-3 top-1/2 -translate-y-1/2 text-[11px] text-muted/70">
                          No milestones yet.
                        </span>
                      ) : null}
                    </div>
                  </div>
                );
              }

              if (row.kind === "section") {
                return (
                  <div
                    key={row.key}
                    className="relative flex border-b border-rule/60 bg-paper/40"
                    style={{ height: row.height }}
                  >
                    <button
                      type="button"
                      onClick={() => toggleCollapse(row.key)}
                      className="sticky left-0 z-20 flex shrink-0 items-center gap-1.5 border-r border-rule bg-paper px-3 text-left"
                      style={{ width: LABEL_WIDTH }}
                    >
                      {row.collapsed ? <ChevronRight size={12} /> : <ChevronDown size={12} />}
                      <span className="text-[10.5px] font-medium text-muted">{row.label}</span>
                      {typeof row.count === "number" ? (
                        <span className="font-mono text-[9.5px] text-muted/70">{row.count}</span>
                      ) : null}
                    </button>
                    <div className="relative shrink-0" style={{ width: contentWidth }}>
                      {row.hint ? (
                        <span className="absolute left-3 top-1/2 -translate-y-1/2 truncate text-[10.5px] text-muted/60">
                          {row.hint}
                        </span>
                      ) : null}
                    </div>
                  </div>
                );
              }

              if (row.kind === "company") {
                const palette = COMPANY_COLORS[row.company.color];
                return (
                  <div
                    key={row.key}
                    className="relative flex border-b border-rule/70"
                    style={{ height: row.height }}
                  >
                    <div
                      className="sticky left-0 z-20 flex shrink-0 items-center gap-2 border-r border-rule px-3"
                      style={{
                        width: LABEL_WIDTH,
                        borderLeft: `6px solid ${palette.base}`,
                        backgroundColor: palette.soft,
                      }}
                    >
                      <div className="min-w-0">
                        <div className="font-mono text-[8px] text-muted">company objective</div>
                        <div
                          className="truncate text-[11.5px] font-semibold"
                          style={{ color: palette.deep }}
                        >
                          {row.company.title}
                        </div>
                      </div>
                      <span className="ml-auto font-mono text-[9px] text-muted">
                        {row.count}
                      </span>
                    </div>
                    <div
                      className="relative shrink-0"
                      style={{
                        width: contentWidth,
                        backgroundColor: `${palette.soft}80`,
                      }}
                    />
                  </div>
                );
              }

              if (row.kind === "objective") {
                const palette = objectivePalette(doc, row.objective);
                const bounds = objectiveBounds(row.objective);
                const bandWidth = bounds ? daysInclusive(bounds.start, bounds.end) * px : 0;
                const progress = objectiveProgress(row.objective);
                return (
                  <div
                    key={row.key}
                    data-row-key={row.key}
                    className="relative flex border-b border-rule/60"
                    style={{ height: row.height }}
                    onMouseEnter={() => setHovered(row.key)}
                    onMouseLeave={() => setHovered(null)}
                  >
                    <div
                      className="sticky left-0 z-20 flex shrink-0 items-center gap-1.5 border-r border-rule bg-sheet px-2"
                      style={{
                        width: LABEL_WIDTH,
                        borderLeft: `3px solid ${palette.base}`,
                        backgroundColor: isHovered ? palette.soft : undefined,
                      }}
                    >
                      <button
                        type="button"
                        onClick={() => toggleCollapse(row.key)}
                        className="text-muted hover:text-ink"
                        aria-label={row.collapsed ? "Expand objective" : "Collapse objective"}
                      >
                        {row.collapsed ? <ChevronRight size={13} /> : <ChevronDown size={13} />}
                      </button>
                      <div className="min-w-0 flex-1">
                        <div className="truncate text-[12px] font-semibold leading-tight">
                          {row.objective.title || "Untitled objective"}
                        </div>
                        <div className="mt-1 flex items-center gap-1.5">
                          <Progress value={progress} color={palette.base} className="max-w-[130px]" />
                          <span className="font-mono text-[9px] text-muted">
                            {Math.round(progress)}%
                          </span>
                        </div>
                      </div>
                    </div>
                    <div className="relative shrink-0" style={{ width: contentWidth }}>
                      {bounds ? (
                        <>
                          <span
                            className="absolute top-1/2 h-[2px] -translate-y-1/2"
                            style={{
                              left: dayDiff(bounds.start, yearStart) * px,
                              width: daysInclusive(bounds.start, bounds.end) * px,
                              backgroundColor: palette.base,
                              opacity: 0.35,
                            }}
                          />
                          {bandWidth > 22 ? (
                            <>
                              <span
                                className="absolute top-1/2 size-[7px] -translate-y-1/2 rounded-full"
                                style={{
                                  left: dayDiff(bounds.start, yearStart) * px - 3,
                                  backgroundColor: palette.base,
                                }}
                              />
                              <span
                                className="absolute top-1/2 size-[7px] -translate-y-1/2 rounded-full"
                                style={{
                                  left: (dayDiff(bounds.end, yearStart) + 1) * px - 4,
                                  backgroundColor: palette.base,
                                }}
                              />
                            </>
                          ) : null}
                        </>
                      ) : null}
                    </div>
                  </div>
                );
              }

              if (row.kind === "kr") {
                const palette = objectivePalette(doc, row.objective);
                const value = krProgress(row.kr);
                const dueDay = dayDiff(row.kr.due, yearStart);
                return (
                  <div
                    key={row.key}
                    className="relative flex border-b border-rule/40"
                    style={{ height: row.height }}
                  >
                    <div
                      className="sticky left-0 z-20 flex shrink-0 items-center gap-1 border-r border-rule bg-sheet py-1 pl-5 pr-2"
                      style={{ width: LABEL_WIDTH }}
                    >
                      <button
                        type="button"
                        onClick={() => toggleCollapse(row.key)}
                        className="text-muted hover:text-ink"
                        aria-label={row.collapsed ? "Expand key result" : "Collapse key result"}
                      >
                        {row.collapsed ? <ChevronRight size={12} /> : <ChevronDown size={12} />}
                      </button>
                      <div className="min-w-0 flex-1">
                        <div className="truncate text-[11.5px] leading-tight text-ink/90">
                          {row.kr.title || "Untitled key result"}
                        </div>
                        <div className="mt-0.5 flex items-center gap-1.5">
                          <Progress value={value} color={palette.base} className="max-w-[120px]" />
                          <span className="shrink-0 font-mono text-[9px] text-muted">
                            {krCounts(row.kr).done}/{krCounts(row.kr).total} initiatives
                          </span>
                        </div>
                      </div>
                    </div>
                    <div className="relative shrink-0" style={{ width: contentWidth }}>
                      {dueDay >= 0 && dueDay < totalDays ? (
                        <span
                          className="absolute bottom-0 top-0 border-l border-dashed"
                          style={{ left: dueDay * px, borderColor: palette.base, opacity: 0.5 }}
                          title={`Due ${row.kr.due}`}
                        />
                      ) : null}
                    </div>
                  </div>
                );
              }

              if (row.kind === "action") {
                const palette = objectivePalette(doc, row.objective);
                const tone = statusStyles(row.action.status, palette.base, palette.soft);
                return (
                  <div
                    key={row.key}
                    data-row-key={row.key}
                    className="relative flex border-b border-rule/30"
                    style={{ height: row.height }}
                  >
                    <div
                      className="sticky left-0 z-20 flex shrink-0 items-center gap-1.5 border-r border-rule bg-sheet pl-9 pr-2"
                      style={{ width: LABEL_WIDTH }}
                    >
                      <StatusMark status={row.action.status} />
                      <span
                        className={clsx(
                          "truncate text-[11.5px]",
                          row.action.status === "implemented" && "done-strike text-muted",
                        )}
                      >
                        {row.action.title || "Untitled initiative"}
                      </span>
                    </div>
                    <div className="relative shrink-0" style={{ width: contentWidth }}>
                      <DraggableBar
                        start={row.action.start}
                        end={row.action.end}
                        px={px}
                        totalDays={totalDays}
                        yearStart={yearStart}
                        selected={selection?.type === "action" && selection.id === row.action.id}
                        tone={tone}
                        status={row.action.status}
                        label={row.action.title || "Untitled initiative"}
                        meta={formatRange(row.action.start, row.action.end)}
                        onSelect={() =>
                          select({
                            type: "action",
                            id: row.action.id,
                            objectiveId: row.objective?.id,
                          })
                        }
                        onChange={(start, end) => {
                          if (!canEditDepartment(role, row.objective?.departmentId)) return;
                          update((draft) => {
                            const target = draft.objectives
                              .flatMap((o) => o.keyResults)
                              .flatMap((kr) => kr.actions)
                              .find((a) => a.id === row.action.id);
                            if (target) {
                              target.start = start;
                              target.end = end;
                            }
                          });
                        }}
                      />
                    </div>
                  </div>
                );
              }

              if (row.kind === "fixed") {
                const kind = FIXED_KIND[row.fixed.kind];
                return (
                  <div
                    key={row.key}
                    data-row-key={row.key}
                    className="relative flex border-b border-rule/30"
                    style={{ height: row.height }}
                  >
                    <div
                      className="sticky left-0 z-20 flex shrink-0 items-center gap-1.5 border-r border-rule bg-sheet pl-4 pr-2"
                      style={{ width: LABEL_WIDTH }}
                    >
                      <span
                        className="inline-block size-[6px] rotate-45"
                        style={{ backgroundColor: kind.color }}
                      />
                      <span className="truncate text-[11px] text-ink/80">{row.fixed.title}</span>
                    </div>
                    <div className="relative shrink-0" style={{ width: contentWidth }}>
                      <DraggableBar
                        start={row.fixed.start}
                        end={row.fixed.end}
                        px={px}
                        totalDays={totalDays}
                        yearStart={yearStart}
                        selected={selection?.type === "fixed" && selection.id === row.fixed.id}
                        tone={{ background: kind.soft, border: kind.color, color: kind.color }}
                        status="not-started"
                        label={row.fixed.title}
                        meta={kind.label}
                        canResize={false}
                        preferSolid
                        onSelect={() => select({ type: "fixed", id: row.fixed.id })}
                        onChange={(start, end) => {
                          if (role?.kind !== "admin") return;
                          update((draft) => {
                            const item = draft.fixed.find((f) => f.id === row.fixed.id);
                            if (item) {
                              item.start = start;
                              item.end = end;
                            }
                          });
                        }}
                      />
                    </div>
                  </div>
                );
              }

              return (
                <div
                  key={row.key}
                  className="relative flex border-b border-rule/20 text-muted/60"
                  style={{ height: row.height }}
                >
                  <div
                    className="sticky left-0 z-20 shrink-0 border-r border-rule bg-sheet"
                    style={{ width: LABEL_WIDTH }}
                  />
                  <div className="relative shrink-0 px-4" style={{ width: contentWidth }}>
                    <span className="absolute left-4 top-1/2 -translate-y-1/2 text-[10.5px]">
                      {row.label}
                    </span>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>

      <div className="absolute bottom-3 right-2 flex max-w-[calc(100%-1rem)] items-center gap-1 rounded-[2px] border border-rule bg-sheet/95 p-0.5 shadow-[0_4px_20px_rgba(21,24,26,0.08)] backdrop-blur sm:right-3 sm:p-1">
        {(
          [
            ["year", "Year"],
            ["quarter", "Quarter"],
            ["month", "Month"],
            ["week", "Week"],
          ] as const
        ).map(([preset, label]) => (
          <button
            key={preset}
            type="button"
            onClick={() => usePlan.getState().requestZoom(preset)}
            className="hidden h-6 rounded-[1px] px-1.5 text-[10.5px] text-muted transition-colors hover:bg-paper hover:text-ink sm:block"
          >
            {label}
          </button>
        ))}
        <span className="mx-0.5 hidden h-4 w-px bg-rule sm:block" />
        <IconButton label="Zoom out" className="h-6 w-6" onClick={() => usePlan.getState().requestZoom("out")}>
          <Minus size={13} />
        </IconButton>
        <span className="w-[44px] text-center font-mono text-[9.5px] text-muted sm:w-[54px]">
          {scaleLabel}
        </span>
        <IconButton label="Zoom in" className="h-6 w-6" onClick={() => usePlan.getState().requestZoom("in")}>
          <Plus size={13} />
        </IconButton>
        <span className="mx-0.5 h-4 w-px bg-rule" />
        <IconButton label="Fit the year" className="h-6 w-6" onClick={() => usePlan.getState().requestZoom("year")}>
          <Maximize2 size={12} />
        </IconButton>
      </div>
    </div>
  );
}
