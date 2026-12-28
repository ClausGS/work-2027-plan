"use client";

import { useState } from "react";
import clsx from "clsx";
import { usePlan } from "@/lib/store";
import { COMPANY_COLORS, KR_HEALTH, KR_HEALTH_ORDER } from "@/lib/colors";
import { departmentOf } from "@/lib/departments";
import { krProgress, objectiveProgress } from "@/lib/rows";
import { QUARTER_KEYS, type QuarterKey } from "./QuarterUpdates";

export function DashboardView() {
  const doc = usePlan((state) => state.doc);
  const [quarter, setQuarter] = useState<QuarterKey>("1");

  const departments = doc.departments ?? [];
  const companyObjectives = doc.companyObjectives ?? [];

  const krs = doc.objectives.flatMap((objective) =>
    objective.keyResults.map((kr) => ({ kr, objective })),
  );

  const healthCount = (key: (typeof KR_HEALTH_ORDER)[number]) =>
    krs.filter(({ kr }) => kr.health === key).length;
  const unset = krs.filter(({ kr }) => !kr.health).length;

  const hasUpdate = (objectiveId: string) => {
    const objective = doc.objectives.find((item) => item.id === objectiveId);
    if (!objective) return false;
    if (objective.updates?.[quarter]?.trim()) return true;
    return objective.keyResults.some(
      (kr) =>
        kr.updates?.[quarter]?.trim() ||
        kr.actions.some((action) => action.updates?.[quarter]?.trim()),
    );
  };

  const missing = departments
    .map((department) => ({
      department,
      objectives: doc.objectives.filter(
        (objective) => objective.departmentId === department.id,
      ),
    }))
    .filter(({ objectives }) => objectives.length > 0)
    .filter(({ objectives }) => !objectives.some((o) => hasUpdate(o.id)));

  const attention = doc.objectives.flatMap((objective) =>
    objective.keyResults
      .filter((kr) => kr.health === "off-target" || kr.health === "review")
      .map((kr) => ({ objective, kr })),
  );

  return (
    <div className="h-full overflow-y-auto bg-paper">
      <div className="mx-auto max-w-[1200px] px-5 py-7 md:px-8 md:py-9">
        <div className="flex flex-wrap items-end justify-between gap-4 border-b border-ink/20 pb-4">
          <div>
            <h1 className="text-[24px] font-semibold leading-none tracking-[-0.03em]">
              Dashboard
            </h1>
            <p className="mt-2 max-w-[62ch] text-[12.5px] leading-relaxed text-muted">
              How the year is actually tracking: key result health, company progress and
              who still owes a quarterly update.
            </p>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() =>
                window.dispatchEvent(
                  new CustomEvent("okr:assistant", {
                    detail: {
                      quarter,
                      prompt: `Give me the Q${quarter} brief: progress by company objective, what is off target or in review, cross-department links, and who has not reported. Keep it to ten lines.`,
                    },
                  }),
                )
              }
              className="h-9 border border-rule bg-sheet px-3 text-[12px] text-muted hover:text-ink"
            >
              Brief me
            </button>
            <div className="flex h-9 rounded-[2px] border border-rule bg-sheet p-[2px]">
              {QUARTER_KEYS.map((key) => (
                <button
                  key={key}
                  type="button"
                  onClick={() => setQuarter(key)}
                  className={clsx(
                    "h-full rounded-[1px] px-3 font-mono text-[11.5px]",
                    quarter === key ? "bg-ink text-sheet" : "text-muted hover:text-ink",
                  )}
                >
                  Q{key}
                </button>
              ))}
            </div>
          </div>
        </div>

        <div className="mt-5 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <Stat label="Company objectives" value={String(companyObjectives.length)} />
          <Stat
            label="On target"
            value={String(healthCount("on-target"))}
            tone={KR_HEALTH["on-target"]}
          />
          <Stat
            label="Off target"
            value={String(healthCount("off-target"))}
            tone={KR_HEALTH["off-target"]}
          />
          <Stat label="Review" value={String(healthCount("review"))} tone={KR_HEALTH.review} />
        </div>

        <p className="mt-2 font-mono text-[10.5px] text-muted">
          {krs.length} key results in total · {unset} without a health status
        </p>

        <section className="mt-8">
          <h2 className="text-[13px] font-medium tracking-[0.01em] text-muted">
            Company objectives
          </h2>
          <div className="mt-2 space-y-3">
            {companyObjectives.map((company) => {
              const palette = COMPANY_COLORS[company.color];
              const objectives = doc.objectives.filter(
                (objective) => objective.companyId === company.id,
              );
              const companyKrs = objectives.flatMap((objective) => objective.keyResults);
              const progress =
                objectives.length === 0
                  ? 0
                  : objectives.reduce((sum, o) => sum + objectiveProgress(o), 0) /
                    objectives.length;
              const off = companyKrs.filter((kr) => kr.health === "off-target").length;
              const review = companyKrs.filter((kr) => kr.health === "review").length;

              return (
                <div
                  key={company.id}
                  className="border border-rule bg-sheet"
                  style={{ borderLeft: `6px solid ${palette.base}` }}
                >
                  <div
                    className="flex flex-wrap items-center gap-x-3 gap-y-1 px-4 py-2.5"
                    style={{ backgroundColor: palette.soft }}
                  >
                    <h3
                      className="text-[16px] font-semibold tracking-[-0.01em]"
                      style={{ color: palette.deep }}
                    >
                      {company.title}
                    </h3>
                    <span className="font-mono text-[10.5px] text-muted">
                      {objectives.length} department{" "}
                      {objectives.length === 1 ? "objective" : "objectives"}
                    </span>
                    <span className="ml-auto font-mono text-[12px] text-muted">
                      {Math.round(progress)}%
                    </span>
                  </div>
                  <div className="flex flex-wrap items-center gap-4 px-4 py-2.5 text-[12px]">
                    <span className="text-muted">
                      {companyKrs.length} key results
                    </span>
                    <span style={{ color: KR_HEALTH["off-target"].color }}>
                      {off} off target
                    </span>
                    <span style={{ color: KR_HEALTH.review.color }}>
                      {review} in review
                    </span>
                  </div>
                </div>
              );
            })}
          </div>
        </section>

        <div className="mt-8 grid gap-6 lg:grid-cols-2">
          <section>
            <h2 className="text-[13px] font-medium tracking-[0.01em] text-muted">
              Needs attention
            </h2>
            <div className="mt-2 divide-y divide-rule/70 border-y border-rule/70">
              {attention.length === 0 ? (
                <p className="py-3 text-[12.5px] text-muted">
                  Nothing off target or in review.
                </p>
              ) : (
                attention.map(({ objective, kr }) => {
                  const config = KR_HEALTH[kr.health ?? "review"];
                  return (
                    <div key={kr.id} className="flex items-start gap-3 py-2.5">
                      <span
                        className="mt-[3px] shrink-0 rounded-[2px] px-1.5 py-0.5 font-mono text-[9px] uppercase tracking-[0.04em]"
                        style={{ backgroundColor: config.soft, color: config.color }}
                      >
                        {config.label}
                      </span>
                      <div className="min-w-0 flex-1">
                        <p className="text-[13px] leading-snug">{kr.title}</p>
                        <p className="mt-0.5 font-mono text-[10.5px] text-muted">
                          {departmentOf(doc, objective)?.name ?? "Unassigned"} ·{" "}
                          {objective.title}
                        </p>
                      </div>
                      <span className="shrink-0 font-mono text-[11px] text-muted">
                        {Math.round(krProgress(kr))}%
                      </span>
                    </div>
                  );
                })
              )}
            </div>
          </section>

          <section>
            <h2 className="text-[13px] font-medium tracking-[0.01em] text-muted">
              Missing a Q{quarter} update
            </h2>
            <div className="mt-2 divide-y divide-rule/70 border-y border-rule/70">
              {missing.length === 0 ? (
                <p className="py-3 text-[12.5px] text-muted">
                  Every department has reported for Q{quarter}.
                </p>
              ) : (
                missing.map(({ department, objectives }) => (
                  <div key={department.id} className="flex items-center gap-3 py-2.5">
                    <span className="flex-1 text-[13px]">{department.name}</span>
                    <span className="font-mono text-[10.5px] text-muted">
                      {objectives.length}{" "}
                      {objectives.length === 1 ? "objective" : "objectives"}
                    </span>
                  </div>
                ))
              )}
            </div>
          </section>
        </div>
      </div>
    </div>
  );
}

function Stat({
  label,
  value,
  tone,
}: {
  label: string;
  value: string;
  tone?: { color: string; soft: string };
}) {
  return (
    <div
      className="border border-rule px-4 py-3"
      style={
        tone
          ? { backgroundColor: tone.soft, borderColor: tone.color }
          : { backgroundColor: "#F1F1ED" }
      }
    >
      <p className="font-mono text-[10px] uppercase tracking-[0.04em] text-muted">{label}</p>
      <p className="mt-1 text-[26px] font-semibold leading-none tracking-[-0.03em]">
        {value}
      </p>
    </div>
  );
}
