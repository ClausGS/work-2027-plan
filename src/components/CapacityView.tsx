"use client";

import { useMemo } from "react";
import { usePlan, PASS_KEY } from "@/lib/store";
import { formatShort, quarterRange } from "@/lib/date";
import { filterDocByDepartment } from "@/lib/departments";
import { Button, Field, inputClass } from "./ui";

export function CapacityView() {
  const storedDoc = usePlan((state) => state.doc);
  const activeDepartment = usePlan((state) => state.activeDepartment);
  const doc = useMemo(
    () => filterDocByDepartment(storedDoc, activeDepartment),
    [storedDoc, activeDepartment],
  );
  const update = usePlan((state) => state.update);

  const { hoursPerWeek, weeksWorked, overheadPct } = doc.settings;
  const gross = Math.round(hoursPerWeek * weeksWorked);
  const overhead = Math.round((gross * overheadPct) / 100);
  const project = gross - overhead;
  const perWeek = weeksWorked > 0 ? project / weeksWorked : 0;
  const perQuarter = project / 4;

  const actions = doc.objectives.flatMap((objective) =>
    objective.keyResults.flatMap((kr) => kr.actions),
  );

  const quarters = ([1, 2, 3, 4] as const).map((q) => {
    const range = quarterRange(doc.year, q);
    const scheduled = actions.filter(
      (action) => action.start <= range.end && action.end >= range.start,
    ).length;
    const milestones = doc.milestones.filter(
      (milestone) => milestone.date >= range.start && milestone.date <= range.end,
    );
    return { q, range, scheduled, milestones };
  });

  return (
    <div className="h-full overflow-y-auto bg-paper">
      <div className="mx-auto max-w-[980px] px-5 py-7 md:px-8 md:py-9">
        <div className="border-b border-ink/20 pb-4">
          <h1 className="text-[24px] font-semibold leading-none tracking-[-0.03em]">Capacity</h1>
          <p className="mt-2 max-w-[68ch] text-[12.5px] leading-relaxed text-muted">
            The job description sets what you are accountable for. Hours set what is possible.
            Together they are the budget every objective draws from.
          </p>
        </div>

        <div className="mt-7 grid gap-8 md:grid-cols-[1fr_320px]">
          <div>
            <p className="font-mono text-[10.5px] text-muted">project capacity · {doc.year}</p>
            <div className="mt-1 flex items-baseline gap-3">
              <span className="text-[54px] font-semibold leading-none tracking-[-0.05em]">
                {project.toLocaleString()}
              </span>
              <span className="font-mono text-[13px] text-muted">hours</span>
            </div>
            <p className="mt-2 max-w-[46ch] text-[12px] leading-relaxed text-muted">
              About {perWeek.toFixed(1)} hours a week, or {Math.round(perQuarter).toLocaleString()}{" "}
              hours per quarter, once overhead is removed.
            </p>

            <div className="mt-6 flex h-9 w-full overflow-hidden border border-rule bg-sheet">
              <div
                className="hatch flex items-center justify-center"
                style={{ width: `${overheadPct}%` }}
                title={`Overhead ${overhead} h`}
              />
              <div
                className="flex items-center justify-center bg-ink text-sheet"
                style={{ width: `${100 - overheadPct}%` }}
                title={`Project work ${project} h`}
              >
                <span className="font-mono text-[9.5px]">
                  {100 - overheadPct}% project work
                </span>
              </div>
            </div>
            <div className="mt-1.5 flex justify-between font-mono text-[9.5px] text-muted">
              <span>
                {overheadPct}% overhead · {overhead.toLocaleString()} h
              </span>
              <span>{gross.toLocaleString()} h gross</span>
            </div>

            <div className="mt-8 border-t border-rule">
              <div className="grid grid-cols-[64px_1fr_90px_128px] gap-2 border-b border-rule py-2 font-mono text-[9.5px] text-muted">
                <span>quarter</span>
                <span>window</span>
                <span className="text-right">hours</span>
                <span className="text-right">scheduled</span>
              </div>
              {quarters.map((quarter) => (
                <div
                  key={quarter.q}
                  className="grid grid-cols-[64px_1fr_90px_128px] items-baseline gap-2 border-b border-rule/50 py-2.5"
                >
                  <span className="font-mono text-[11px]">Q{quarter.q}</span>
                  <span className="font-mono text-[10px] text-muted">
                    {formatShort(quarter.range.start)} – {formatShort(quarter.range.end)}
                  </span>
                  <span className="text-right font-mono text-[11.5px]">
                    {Math.round(perQuarter).toLocaleString()}
                  </span>
                  <span
                    className="text-right font-mono text-[9.5px] text-muted"
                    style={{ whiteSpace: "nowrap" }}
                  >
                    {quarter.scheduled}{" "}
                    {quarter.scheduled === 1 ? "initiative" : "initiatives"} ·{" "}
                    {quarter.milestones.length}{" "}
                    {quarter.milestones.length === 1 ? "milestone" : "milestones"}
                  </span>
                </div>
              ))}
            </div>

            <p className="mt-4 max-w-[60ch] text-[11px] leading-relaxed text-muted/80">
              This splits the year evenly. It will not stay even: trade fairs, factory shutdowns
              and the January setup compress some quarters. Use it as a ceiling, not a target.
            </p>
          </div>

          <div className="border-l-0 border-rule md:border-l md:pl-6">
            <p className="text-[10.5px] font-medium tracking-[0.02em] text-muted">Role</p>
            <div className="mt-3 space-y-3">
              <Field label="Title">
                <input
                  value={doc.settings.roleTitle ?? ""}
                  placeholder="What is the job called?"
                  onChange={(event) =>
                    update((draft) => {
                      draft.settings.roleTitle = event.target.value;
                    })
                  }
                  className={inputClass}
                />
              </Field>
              <Field
                label="Core responsibilities"
                hint="Three to five lines. The outcomes you own, not the tasks you do."
              >
                <textarea
                  value={doc.settings.roleNotes ?? ""}
                  rows={5}
                  placeholder="Paste the job description here when it lands."
                  onChange={(event) =>
                    update((draft) => {
                      draft.settings.roleNotes = event.target.value;
                    })
                  }
                  className={`${inputClass} resize-y`}
                />
              </Field>
            </div>

            <div className="mb-4 mt-6 border-t border-rule pt-4">
              <p className="text-[10.5px] font-medium tracking-[0.02em] text-muted">Assumptions</p>
            </div>
            <div className="mt-3 space-y-3">
              <Field label="Contract hours per week">
                <input
                  type="number"
                  min={1}
                  max={80}
                  value={hoursPerWeek}
                  onChange={(event) =>
                    update((draft) => {
                      draft.settings.hoursPerWeek = Math.max(1, Number(event.target.value) || 1);
                    })
                  }
                  className={`${inputClass} font-mono`}
                />
              </Field>
              <Field label="Weeks worked per year" hint="52 weeks minus holiday and public holidays.">
                <input
                  type="number"
                  min={1}
                  max={52}
                  value={weeksWorked}
                  onChange={(event) =>
                    update((draft) => {
                      draft.settings.weeksWorked = Math.min(
                        52,
                        Math.max(1, Number(event.target.value) || 1),
                      );
                    })
                  }
                  className={`${inputClass} font-mono`}
                />
              </Field>
              <Field
                label="Meetings, email and admin"
                hint="A rough share is enough. Measure one normal week if unsure."
              >
                <div className="flex items-center gap-2">
                  <input
                    type="range"
                    min={0}
                    max={80}
                    step={1}
                    value={overheadPct}
                    onChange={(event) =>
                      update((draft) => {
                        draft.settings.overheadPct = Number(event.target.value);
                      })
                    }
                    className="h-1 flex-1 accent-[#15181a]"
                  />
                  <span className="w-10 text-right font-mono text-[11px]">{overheadPct}%</span>
                </div>
              </Field>
            </div>

            <div className="mt-5 border-t border-rule pt-4">
              <p className="font-mono text-[9.5px] leading-relaxed text-muted">
                {hoursPerWeek} h × {weeksWorked} wk = {gross.toLocaleString()} h
                <br />
                − {overheadPct}% overhead = {project.toLocaleString()} h
              </p>
            </div>

            <div className="mt-5 border border-rule bg-sheet p-3">
              <p className="text-[11px] leading-relaxed text-muted">
                The first two weeks of January are setup, not delivery. Leave them out of the
                quarterly split, or subtract them from Q1 when you know the dates.
              </p>
            </div>

            <div className="mt-5 border-t border-rule pt-4">
              <p className="text-[10.5px] font-medium tracking-[0.02em] text-muted">
                This device
              </p>
              <div className="mt-2 flex flex-wrap gap-2">
                <Button
                  size="sm"
                  onClick={() => {
                    const blob = new Blob([JSON.stringify(doc, null, 2)], {
                      type: "application/json",
                    });
                    const url = URL.createObjectURL(blob);
                    const link = document.createElement("a");
                    link.href = url;
                    link.download = `work-2027-${new Date().toISOString().slice(0, 10)}.json`;
                    link.click();
                    URL.revokeObjectURL(url);
                  }}
                >
                  Export a copy
                </Button>
                <Button
                  size="sm"
                  onClick={() => {
                    window.localStorage.removeItem(PASS_KEY);
                    const state = usePlan.getState();
                    state.setPasscode(null);
                    state.setAuth("locked");
                  }}
                >
                  Lock this device
                </Button>
              </div>
              <p className="mt-2 text-[10.5px] leading-relaxed text-muted/80">
                Export downloads the plan as JSON. Locking forgets the passcode here; the plan
                stays on the server.
              </p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
