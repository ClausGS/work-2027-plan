"use client";

import { useState } from "react";
import { Building2, Loader2, Menu, Settings, Target } from "lucide-react";
import clsx from "clsx";
import { usePlan } from "@/lib/store";
import type { View } from "@/lib/types";
import { IconButton } from "./ui";
import { DepartmentSwitcher } from "./Departments";
import { YearSwitcher } from "./YearSwitcher";
import { FeedbackButton } from "./Feedback";

const VIEWS: { id: View; label: string }[] = [
  { id: "timeline", label: "Timeline" },
  { id: "okrs", label: "OKRs" },
];

const ADMIN_VIEWS: { id: View; label: string }[] = [
  { id: "timeline", label: "Timeline" },
  { id: "okrs", label: "OKRs" },
  { id: "dashboard", label: "Dashboard" },
];

export type AddKind = "action" | "milestone" | "fixed";

function SyncBadge() {
  const sync = usePlan((state) => state.sync);
  const updatedAt = usePlan((state) => state.doc.updatedAt);

  const time = new Date(updatedAt).toLocaleTimeString([], {
    hour: "2-digit",
    minute: "2-digit",
  });

  const config = {
    local: { color: "#8A8F88", label: "Local" },
    saving: { color: "#A07329", label: "Saving" },
    saved: { color: "#5B7355", label: `Saved ${time}` },
    error: { color: "#B0422A", label: "Local only" },
  }[sync];

  return (
    <span
      className="hidden items-center gap-1.5 font-mono text-[10.5px] text-muted md:inline-flex"
      title={
        sync === "error"
          ? "The server could not be reached. Changes are saved on this device."
          : "Autosaves after every change"
      }
    >
      {sync === "saving" ? (
        <Loader2 size={11} className="animate-spin" />
      ) : (
        <span
          className="inline-block size-[6px] rounded-full"
          style={{ backgroundColor: config.color }}
        />
      )}
      {config.label}
    </span>
  );
}

export function Header({ onOpenSidebar }: { onOpenSidebar: () => void }) {
  const view = usePlan((state) => state.view);
  const setView = usePlan((state) => state.setView);
  const setActiveDepartment = usePlan((state) => state.setActiveDepartment);
  const role = usePlan((state) => state.role);
  const isAdmin = role?.kind === "admin";
  const isCeo = role?.kind === "ceo";
  const canManage = isAdmin || isCeo;
  const [gearOpen, setGearOpen] = useState(false);

  return (
    <header className="flex h-14 shrink-0 items-center gap-2 border-b border-rule bg-sheet px-2.5 md:px-4">
      <IconButton label="Open navigation" className="lg:hidden" onClick={onOpenSidebar}>
        <Menu size={17} />
      </IconButton>

      <div className="flex h-7 items-center justify-center rounded-[2px] bg-ink px-1.5 font-mono text-[10px] font-semibold tracking-[0.08em] text-sheet">
        OKR
      </div>

      <div className="hidden min-w-0 items-center gap-1.5 sm:flex">
        <YearSwitcher />
        <span className="shrink-0 text-[13px] text-muted">—</span>
        <DepartmentSwitcher onManage={() => setView("departments")} />
      </div>

      <nav className="ml-2 flex h-full items-stretch md:ml-5" aria-label="Views">
        {(canManage ? ADMIN_VIEWS : VIEWS).map((item) => (
          <button
            key={item.id}
            type="button"
            onClick={() => {
              if (item.id === "okrs" && canManage) setActiveDepartment(null);
              setView(item.id);
            }}
            aria-current={view === item.id ? "page" : undefined}
            className={clsx(
              "relative -mb-px border-b-2 px-2.5 text-[12.5px] transition-colors md:px-3",
              view === item.id
                ? "border-ink text-ink"
                : "border-transparent text-muted hover:text-ink",
            )}
          >
            {item.label}
          </button>
        ))}
      </nav>

      <div className="ml-auto flex items-center gap-2">
        <FeedbackButton />
        <SyncBadge />

        {canManage ? (
          <div className="relative">
            <IconButton
              label="Settings"
              aria-expanded={gearOpen}
              onClick={() => setGearOpen((value) => !value)}
            >
              <Settings size={16} />
            </IconButton>
            {gearOpen ? (
              <>
                <div
                  className="fixed inset-0 z-40"
                  onClick={() => setGearOpen(false)}
                />
                <div className="absolute right-0 top-full z-50 mt-2 w-[220px] border border-rule bg-sheet py-1 shadow-[0_12px_40px_rgba(21,24,26,0.16)]">
                  <button
                    type="button"
                    onClick={() => {
                      setGearOpen(false);
                      setView("company");
                    }}
                    className="flex w-full items-start gap-2.5 px-3 py-2 text-left hover:bg-paper"
                  >
                    <Target size={14} className="mt-0.5 text-muted" />
                    <span>
                      <span className="block text-[12.5px] font-medium">
                        Company objectives
                      </span>
                      <span className="block text-[11px] text-muted">
                        The CEO&apos;s objectives and key results
                      </span>
                    </span>
                  </button>
                  {isAdmin ? (
                    <button
                      type="button"
                      onClick={() => {
                        setGearOpen(false);
                        setView("departments");
                      }}
                      className="flex w-full items-start gap-2.5 px-3 py-2 text-left hover:bg-paper"
                    >
                      <Building2 size={14} className="mt-0.5 text-muted" />
                      <span>
                        <span className="block text-[12.5px] font-medium">Departments</span>
                        <span className="block text-[11px] text-muted">
                          Owners, passcodes and who takes part
                        </span>
                      </span>
                    </button>
                  ) : null}
                </div>
              </>
            ) : null}
          </div>
        ) : null}
      </div>
    </header>
  );
}
