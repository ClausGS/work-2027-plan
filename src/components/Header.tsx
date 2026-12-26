"use client";

import { useEffect, useRef, useState } from "react";
import { Diamond, Flag, Loader2, Menu, Plus, Check } from "lucide-react";
import clsx from "clsx";
import { usePlan } from "@/lib/store";
import type { View } from "@/lib/types";
import { Button, IconButton } from "./ui";
import { DepartmentSwitcher } from "./Departments";

const VIEWS: { id: View; label: string }[] = [
  { id: "timeline", label: "Timeline" },
  { id: "okrs", label: "OKRs" },
  { id: "capacity", label: "Capacity" },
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

export function Header({ onAdd, onOpenSidebar }: { onAdd: (kind: AddKind) => void; onOpenSidebar: () => void }) {
  const view = usePlan((state) => state.view);
  const setView = usePlan((state) => state.setView);
  const role = usePlan((state) => state.role);
  const isAdmin = role?.kind === "admin";
  const [menuOpen, setMenuOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!menuOpen) return;
    const onClick = (event: MouseEvent) => {
      if (!menuRef.current?.contains(event.target as Node)) setMenuOpen(false);
    };
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") setMenuOpen(false);
    };
    document.addEventListener("mousedown", onClick);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onClick);
      document.removeEventListener("keydown", onKey);
    };
  }, [menuOpen]);

  return (
    <header className="flex h-14 shrink-0 items-center gap-2 border-b border-rule bg-sheet px-2.5 md:px-4">
      <IconButton label="Open navigation" className="lg:hidden" onClick={onOpenSidebar}>
        <Menu size={17} />
      </IconButton>

      <div className="flex h-7 items-center justify-center rounded-[2px] bg-ink px-1.5 font-mono text-[10px] font-semibold tracking-[0.08em] text-sheet">
        OKR
      </div>

      <div className="hidden min-w-0 items-center gap-1.5 sm:flex">
        <span className="shrink-0 text-[13px] font-semibold tracking-[-0.01em]">
          2027
        </span>
        <span className="shrink-0 text-[13px] text-muted">—</span>
        <DepartmentSwitcher onManage={() => setView("departments")} />
      </div>

      <nav className="ml-2 flex h-full items-stretch md:ml-5" aria-label="Views">
        {(isAdmin ? [...VIEWS, { id: "departments" as View, label: "Departments" }] : VIEWS).map(
          (item) => (
          <button
            key={item.id}
            type="button"
            onClick={() => setView(item.id)}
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
          ),
        )}
      </nav>

      <div className="ml-auto flex items-center gap-2">
        <SyncBadge />

        <div className="relative" ref={menuRef}>
          <Button
            variant="primary"
            size="sm"
            onClick={() => setMenuOpen((open) => !open)}
            aria-expanded={menuOpen}
            aria-haspopup="menu"
            className="h-8"
          >
            <Plus size={14} />
            Add
          </Button>
          {menuOpen ? (
            <div
              role="menu"
              className="absolute right-0 top-full z-50 mt-2 w-[232px] rounded-[3px] border border-rule bg-sheet py-1 shadow-[0_12px_40px_rgba(21,24,26,0.16)]"
            >
              {(
                [
                  {
                    kind: "action",
                    label: "Key Initiative",
                    hint: "Work that moves a key result",
                    icon: Check,
                  },
                  { kind: "milestone", label: "Milestone", hint: "A date that matters", icon: Flag },
                  { kind: "fixed", label: "Fixed date", hint: "Fairs, shutdowns, holidays", icon: Diamond },
                ] as const
              )
                .filter((item) => isAdmin || item.kind === "action")
                .map((item) => (
                <button
                  key={item.kind}
                  type="button"
                  role="menuitem"
                  onClick={() => {
                    setMenuOpen(false);
                    onAdd(item.kind);
                  }}
                  className="flex w-full items-start gap-2.5 px-3 py-2 text-left transition-colors hover:bg-paper"
                >
                  <item.icon size={14} className="mt-0.5 text-muted" />
                  <span>
                    <span className="block text-[12.5px] font-medium">{item.label}</span>
                    <span className="block text-[11px] text-muted">{item.hint}</span>
                  </span>
                </button>
              ))}
            </div>
          ) : null}
        </div>
      </div>
    </header>
  );
}
