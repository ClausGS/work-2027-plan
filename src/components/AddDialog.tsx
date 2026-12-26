"use client";

import { useState } from "react";
import { usePlan } from "@/lib/store";
import { addDays, todayIso } from "@/lib/date";
import type { FixedKind } from "@/lib/types";
import type { AddKind } from "./Header";
import { Button, Dialog, Field, inputClass } from "./ui";

const FIXED_KINDS: { value: FixedKind; label: string }[] = [
  { value: "event", label: "Event" },
  { value: "factory", label: "Factory" },
  { value: "holiday", label: "Holiday" },
  { value: "review", label: "Review" },
];

export function AddDialog({ kind, onClose }: { kind: AddKind | null; onClose: () => void }) {
  const doc = usePlan((state) => state.doc);
  const update = usePlan((state) => state.update);
  const select = usePlan((state) => state.select);
  const jumpTo = usePlan((state) => state.jumpTo);

  const fallbackStart = todayIso().startsWith(String(doc.year))
    ? todayIso()
    : `${doc.year}-01-05`;

  const role = usePlan((state) => state.role);
  const canEditAll = role?.kind === "admin";
  const krOptions = doc.objectives
    .filter(
      (objective) =>
        canEditAll ||
        !role ||
        (role.kind === "department" && objective.departmentId === role.departmentId),
    )
    .flatMap((objective) =>
      objective.keyResults.map((kr) => ({
        id: kr.id,
        label: `${objective.title || "Untitled objective"} · ${kr.title || "Untitled key result"}`,
      })),
    );

  const [title, setTitle] = useState("");
  const [destination, setDestination] = useState(krOptions[0]?.id ?? "");
  const [start, setStart] = useState(fallbackStart);
  const [end, setEnd] = useState(addDays(fallbackStart, 4));
  const [date, setDate] = useState(`${doc.year}-01-15`);
  const [fixedKind, setFixedKind] = useState<FixedKind>("event");

  function submit(event: React.FormEvent) {
    event.preventDefault();
    const clean = title.trim();
    if (!clean) return;

    if (kind === "action") {
      if (!destination) return;
      const id = crypto.randomUUID();
      update((draft) => {
        const action = {
          id,
          title: clean,
          start,
          end: end < start ? start : end,
          status: "not-started" as const,
        };
        for (const objective of draft.objectives) {
          const kr = objective.keyResults.find((item) => item.id === destination);
          if (kr) kr.actions.push(action);
        }
      });
      const key = `kr:${destination}`;
      if (usePlan.getState().collapsed.includes(key)) {
        usePlan.getState().toggleCollapse(key);
      }
      select({ type: "action", id });
      jumpTo(start);
    }

    if (kind === "milestone") {
      if (!canEditAll) return;
      const id = crypto.randomUUID();
      update((draft) => {
        draft.milestones.push({ id, title: clean, date, done: false });
      });
      select({ type: "milestone", id });
      jumpTo(date);
    }

    if (kind === "fixed") {
      if (!canEditAll) return;
      const id = crypto.randomUUID();
      update((draft) => {
        draft.fixed.push({ id, title: clean, start, end: end < start ? start : end, kind: fixedKind });
      });
      select({ type: "fixed", id });
      jumpTo(start);
    }

    onClose();
  }

  return (
    <Dialog
      open={kind !== null}
      onClose={onClose}
      title={
        kind === "action" ? "Add a key initiative" : kind === "milestone" ? "Add a milestone" : "Add a fixed date"
      }
      description={
        kind === "action"
          ? "Dated work that moves a key result."
          : kind === "milestone"
            ? "A date that matters on the year view. Keep the list short."
            : "Something immovable. Place it before the rest of the plan."
      }
    >
      <form onSubmit={submit} className="space-y-3.5">
        <Field label="Title">
          <input
            autoFocus
            value={title}
            onChange={(event) => setTitle(event.target.value)}
            placeholder={
              kind === "action" ? "What gets done?" : kind === "milestone" ? "What is reached?" : "What is fixed?"
            }
            className={inputClass}
          />
        </Field>

        {kind === "action" ? (
          <Field label="Belongs to" hint={krOptions.length === 0 ? "No key results yet — add one in the OKRs view." : undefined}>
            <select
              value={destination}
              onChange={(event) => setDestination(event.target.value)}
              disabled={krOptions.length === 0}
              className={inputClass}
            >
              {krOptions.length === 0 ? <option value="">No key results</option> : null}
              {krOptions.map((option) => (
                <option key={option.id} value={option.id}>
                  {option.label}
                </option>
              ))}
            </select>
          </Field>
        ) : null}

        {kind === "milestone" ? (
          <Field label="Date">
            <input
              type="date"
              value={date}
              onChange={(event) => setDate(event.target.value)}
              className={inputClass}
            />
          </Field>
        ) : (
          <div className="grid grid-cols-2 gap-2">
            <Field label="Start">
              <input
                type="date"
                value={start}
                onChange={(event) => setStart(event.target.value)}
                className={inputClass}
              />
            </Field>
            <Field label="End">
              <input
                type="date"
                value={end}
                onChange={(event) => setEnd(event.target.value)}
                className={inputClass}
              />
            </Field>
          </div>
        )}

        {kind === "fixed" ? (
          <Field label="Kind">
            <select
              value={fixedKind}
              onChange={(event) => setFixedKind(event.target.value as FixedKind)}
              className={inputClass}
            >
              {FIXED_KINDS.map((item) => (
                <option key={item.value} value={item.value}>
                  {item.label}
                </option>
              ))}
            </select>
          </Field>
        ) : null}

        <div className="flex justify-end gap-2 border-t border-rule pt-3.5">
          <Button type="button" onClick={onClose}>
            Cancel
          </Button>
          <Button
            type="submit"
            variant="primary"
            disabled={!title.trim() || (kind === "action" && !destination)}
          >
            Add
          </Button>
        </div>
      </form>
    </Dialog>
  );
}
