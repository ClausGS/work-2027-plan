"use client";

import { useState } from "react";
import clsx from "clsx";
import type { Action, KeyResult, Objective, QuarterUpdates } from "@/lib/types";

export const QUARTER_KEYS = ["1", "2", "3", "4"] as const;
export type QuarterKey = (typeof QUARTER_KEYS)[number];

const QUARTERS_KEY = "w27:update-quarters";

/** The quarter chips are a remembered multi-select; Q1 is the default. */
export function storedQuarterSelection(): QuarterKey[] {
  if (typeof window === "undefined") return ["1"];
  try {
    const raw = window.localStorage.getItem(QUARTERS_KEY);
    const parsed: unknown = raw ? JSON.parse(raw) : null;
    const keys = Array.isArray(parsed)
      ? QUARTER_KEYS.filter((key) => parsed.includes(key))
      : [];
    return keys.length > 0 ? keys : ["1"];
  } catch {
    return ["1"];
  }
}

export function saveQuarterSelection(keys: QuarterKey[]) {
  try {
    window.localStorage.setItem(QUARTERS_KEY, JSON.stringify(keys));
  } catch {
    // Storage can be unavailable in private modes; the selection still works.
  }
}

export function toggleQuarterSelection(
  keys: QuarterKey[],
  key: QuarterKey,
): QuarterKey[] {
  if (keys.includes(key)) {
    return keys.length === 1 ? keys : keys.filter((item) => item !== key);
  }
  return QUARTER_KEYS.filter((item) => item === key || keys.includes(item));
}

const fieldClass =
  "w-full rounded-[2px] border border-rule bg-sheet px-3 py-2 text-[12.5px] leading-relaxed text-ink placeholder:text-muted/40 focus:border-ink/40 focus:outline-none";

export function QuarterlyEditor({
  value,
  onChange,
  label = "Quarterly update",
}: {
  value?: QuarterUpdates;
  onChange: (next: QuarterUpdates) => void;
  label?: string;
}) {
  const [quarter, setQuarter] = useState<QuarterKey>("1");
  const text = value?.[quarter] ?? "";

  return (
    <div>
      <div className="mb-1.5 flex items-center gap-2">
        <span className="text-[11px] font-medium tracking-[0.02em] text-muted">
          {label}
        </span>
        <div className="ml-auto flex rounded-[2px] border border-rule bg-sheet p-[2px]">
          {QUARTER_KEYS.map((key) => (
            <button
              key={key}
              type="button"
              onClick={() => setQuarter(key)}
              aria-pressed={quarter === key}
              className={clsx(
                "h-6 rounded-[1px] px-2 font-mono text-[10.5px]",
                quarter === key ? "bg-ink text-sheet" : "text-muted hover:text-ink",
              )}
            >
              Q{key}
            </button>
          ))}
        </div>
      </div>
      <textarea
        value={text}
        rows={3}
        onChange={(event) =>
          onChange({ ...(value ?? {}), [quarter]: event.target.value })
        }
        placeholder={`What moved in Q${quarter}? What did not, and why?`}
        className={fieldClass}
      />
      <p className="mt-1 font-mono text-[10px] text-muted/70">
        Saved per quarter. Empty quarters stay hidden.
      </p>
    </div>
  );
}

export interface CompiledUpdate {
  label: string;
  text: string;
}

export function compileQuarter(
  objective: Objective,
  quarter: QuarterKey,
): CompiledUpdate[] {
  const rows: CompiledUpdate[] = [];
  const own = objective.updates?.[quarter];
  if (own?.trim()) rows.push({ label: "Department", text: own.trim() });

  for (const kr of objective.keyResults) {
    const krText = kr.updates?.[quarter];
    if (krText?.trim()) {
      rows.push({ label: `KR · ${kr.title || "Untitled key result"}`, text: krText.trim() });
    }
    for (const action of kr.actions) {
      const actionText = action.updates?.[quarter];
      if (actionText?.trim()) {
        rows.push({
          label: action.title || "Untitled initiative",
          text: actionText.trim(),
        });
      }
    }
  }

  return rows;
}

export type UpdateCarrier = Objective | KeyResult | Action;
