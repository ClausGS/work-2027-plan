"use client";

import { useState } from "react";
import { Check, ChevronDown, Plus } from "lucide-react";
import clsx from "clsx";
import { DOC_KEY, usePlan } from "@/lib/store";
import { changeYears, fetchRemote } from "@/lib/sync";

export function YearSwitcher() {
  const passcode = usePlan((state) => state.passcode);
  const role = usePlan((state) => state.role);
  const viewYear = usePlan((state) => state.viewYear);
  const liveYear = usePlan((state) => state.liveYear);
  const years = usePlan((state) => state.years);
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);

  const isAdmin = role?.kind === "admin" || role?.kind === "ceo";

  if (!isAdmin) {
    return (
      <span className="shrink-0 text-[13px] font-semibold tracking-[-0.01em]">
        {viewYear}
      </span>
    );
  }

  const loadYear = async (year: number) => {
    if (!passcode) return;
    const result = await fetchRemote(passcode, year);
    if (result.status !== "ok" || !result.doc) return;
    const store = usePlan.getState();
    store.setDoc(result.doc, { keepSelection: true });
    store.setViewYear(result.doc.year);
    store.setServerUpdatedAt(result.doc.updatedAt);
    store.setSync("saved");
    if (result.liveYear) store.setYears(result.years, result.liveYear);
    window.localStorage.setItem(DOC_KEY, JSON.stringify(result.doc));
  };

  const makeLive = async () => {
    if (!passcode) return;
    setBusy(true);
    const result = await changeYears(passcode, { action: "make-live", year: viewYear });
    if (result.status === "ok") {
      usePlan.getState().setYears(result.years, result.liveYear);
    }
    setBusy(false);
    setOpen(false);
  };

  const startYear = async () => {
    if (!passcode) return;
    setBusy(true);
    const nextYear = Math.max(...years, new Date().getFullYear()) + 1;
    const result = await changeYears(passcode, { action: "start", year: nextYear });
    if (result.status === "ok") {
      usePlan.getState().setYears(result.years, result.liveYear);
      await loadYear(nextYear);
    }
    setBusy(false);
    setOpen(false);
  };

  const nextYear = Math.max(...years, new Date().getFullYear()) + 1;

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="flex shrink-0 items-center gap-0.5 text-[13px] font-semibold tracking-[-0.01em]"
        aria-label="Choose year"
      >
        {viewYear}
        {viewYear === liveYear ? (
          <span className="ml-1 rounded-[2px] bg-[#5B7355] px-1 py-[1px] font-mono text-[8px] font-medium uppercase tracking-[0.04em] text-sheet">
            live
          </span>
        ) : null}
        <ChevronDown size={12} className="text-muted" />
      </button>

      {open ? (
        <div
          className="fixed inset-0 z-[70] flex items-start justify-center bg-ink/25 px-4 pt-16"
          onClick={() => setOpen(false)}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-label="Years"
            className="w-full max-w-[340px] rounded-[4px] border border-rule bg-sheet px-2 py-2 shadow-[0_16px_50px_rgba(21,24,26,0.2)]"
            onClick={(event) => event.stopPropagation()}
          >
            <p className="px-2 pb-1 pt-1 font-mono text-[10px] uppercase tracking-[0.04em] text-muted">
              Years
            </p>
            {years.map((year) => (
              <button
                key={year}
                type="button"
                onClick={async () => {
                  setOpen(false);
                  await loadYear(year);
                }}
                className={clsx(
                  "flex w-full items-center gap-2 rounded-[2px] px-2 py-2 text-left hover:bg-paper",
                  year === viewYear && "bg-paper",
                )}
              >
                <span className="flex-1 text-[14px]">{year}</span>
                {year === liveYear ? (
                  <span className="rounded-[2px] bg-[#5B7355] px-1 py-[1px] font-mono text-[8px] uppercase tracking-[0.04em] text-sheet">
                    live
                  </span>
                ) : null}
                {year === viewYear ? <Check size={14} /> : null}
              </button>
            ))}

            <div className="mt-1 border-t border-rule">
              {viewYear !== liveYear ? (
                <button
                  type="button"
                  disabled={busy}
                  onClick={makeLive}
                  className="flex w-full items-center gap-2 px-2 py-3 text-left text-[12.5px] text-muted hover:text-ink"
                >
                  <Check size={13} /> Make {viewYear} live
                </button>
              ) : null}
              <button
                type="button"
                disabled={busy}
                onClick={startYear}
                className="flex w-full items-center gap-2 px-2 py-3 text-left text-[12.5px] text-muted hover:text-ink"
              >
                <Plus size={13} /> Start {nextYear}
              </button>
            </div>
          </div>
        </div>
      ) : null}
    </>
  );
}
