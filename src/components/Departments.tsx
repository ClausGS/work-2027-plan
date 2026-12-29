"use client";

import { useState } from "react";
import { Check, EllipsisVertical, Lock, LogOut, Plus, Trash2, X } from "lucide-react";
import clsx from "clsx";
import { PASS_KEY, usePlan } from "@/lib/store";
import { canEditDepartment, getDepartments } from "@/lib/departments";
import type { Department } from "@/lib/types";
import { Button, inputClass } from "./ui";

function slugCode(name: string) {
  return `${name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/(^-|-$)/g, "")}-2027`;
}

function DepartmentForm({
  department,
  onClose,
}: {
  department: Department | "new";
  onClose: () => void;
}) {
  const update = usePlan((state) => state.update);
  const existing = department === "new" ? null : department;
  const [name, setName] = useState(existing?.name ?? "");
  const [owner, setOwner] = useState(existing?.owner ?? "");
  const [code, setCode] = useState(existing?.code ?? "");
  const [confirmDelete, setConfirmDelete] = useState(false);

  const save = () => {
    const clean = name.trim();
    if (!clean) return;
    const nextCode = code.trim() || slugCode(clean);
    update((draft) => {
      draft.departments ??= [];
      if (existing) {
        const item = draft.departments.find((entry) => entry.id === existing.id);
        if (item) {
          item.name = clean;
          item.owner = owner.trim() || undefined;
          item.code = nextCode;
        }
      } else {
        draft.departments.push({
          id: crypto.randomUUID(),
          name: clean,
          owner: owner.trim() || undefined,
          code: nextCode,
        });
      }
    });
    onClose();
  };

  const remove = () => {
    if (!existing) return;
    if (!confirmDelete) {
      setConfirmDelete(true);
      return;
    }
    update((draft) => {
      draft.departments = (draft.departments ?? []).filter(
        (entry) => entry.id !== existing.id,
      );
      for (const objective of draft.objectives) {
        if (objective.departmentId === existing.id) objective.departmentId = undefined;
      }
    });
    onClose();
  };

  return (
    <div className="border border-rule bg-sheet p-4">
      <div className="flex items-center gap-2">
        <h2 className="text-[15px] font-semibold">
          {existing ? "Edit department" : "New department"}
        </h2>
        <button
          type="button"
          onClick={onClose}
          aria-label="Close"
          className="ml-auto p-1 text-muted"
        >
          <X size={15} />
        </button>
      </div>

      <label className="mt-4 block">
        <span className="mb-1 block font-mono text-[10px] uppercase tracking-[0.04em] text-muted">
          Department
        </span>
        <input
          autoFocus
          value={name}
          onChange={(event) => setName(event.target.value)}
          placeholder="Design, Finance, Sales UK…"
          className={`${inputClass} h-10`}
        />
      </label>

      <div className="mt-3 grid gap-3 sm:grid-cols-2">
        <label className="block">
          <span className="mb-1 block font-mono text-[10px] uppercase tracking-[0.04em] text-muted">
            Owner
          </span>
          <input
            value={owner}
            onChange={(event) => setOwner(event.target.value)}
            placeholder="Who leads this department"
            className={`${inputClass} h-10`}
          />
        </label>

        <label className="block">
          <span className="mb-1 block font-mono text-[10px] uppercase tracking-[0.04em] text-muted">
            Passcode
          </span>
          <div className="flex gap-1.5">
            <input
              value={code}
              onChange={(event) => setCode(event.target.value)}
              placeholder={slugCode(name || "department")}
              className={`${inputClass} h-10 font-mono text-[12.5px]`}
            />
            <Button
              type="button"
              onClick={() => setCode(slugCode(name || "department"))}
              className="shrink-0"
            >
              Generate
            </Button>
          </div>
        </label>
      </div>

      <p className="mt-2 text-[11px] text-muted">
        The passcode unlocks this department in edit mode. Leave it empty to use the
        generated one.
      </p>

      <div className="mt-4 flex flex-wrap gap-2">
        <Button type="button" variant="primary" onClick={save} disabled={!name.trim()}>
          Save
        </Button>
        <Button type="button" onClick={onClose}>
          Cancel
        </Button>
        {existing ? (
          <button
            type="button"
            onClick={remove}
            className={clsx(
              "ml-auto flex items-center gap-1.5 px-1 text-[12px]",
              confirmDelete ? "text-accent" : "text-muted hover:text-ink",
            )}
          >
            <Trash2 size={12} />
            {confirmDelete ? "Tap again — objectives become unassigned" : "Delete"}
          </button>
        ) : null}
      </div>
    </div>
  );
}


export function DepartmentsPage({ onClose }: { onClose?: () => void }) {
  const departments = usePlan((state) => getDepartments(state.doc));
  const objectives = usePlan((state) => state.doc.objectives);
  const [editing, setEditing] = useState<Department | "new" | null>(null);

  return (
    <div className="h-full overflow-y-auto bg-paper">
      <div className="mx-auto max-w-[760px] px-4 py-6 md:px-8 md:py-9">
        <div className="flex items-start gap-3 border-b border-ink/20 pb-4">
          <div className="min-w-0">
            <h1 className="text-[24px] font-semibold leading-none tracking-[-0.03em]">
              Departments
            </h1>
            <p className="mt-2 max-w-[62ch] text-[12.5px] leading-relaxed text-muted">
              Each department owns its department objectives. The passcode opens the plan
              for that department in edit mode; the admin passcode opens everything.
            </p>
          </div>
          {onClose ? (
            <button
              type="button"
              onClick={onClose}
              aria-label="Close departments"
              className="ml-auto flex size-9 shrink-0 items-center justify-center border border-rule text-muted"
            >
              <X size={16} />
            </button>
          ) : null}
        </div>

        {editing ? (
          <div className="mt-5">
            <DepartmentForm department={editing} onClose={() => setEditing(null)} />
          </div>
        ) : (
          <>
            <div className="mt-5 divide-y divide-rule/70 border-y border-rule/70">
              {departments.length === 0 ? (
                <p className="py-4 text-[13px] text-muted">No departments yet.</p>
              ) : (
                departments.map((department) => {
                  const count = objectives.filter(
                    (objective) => objective.departmentId === department.id,
                  ).length;
                  return (
                    <button
                      key={department.id}
                      type="button"
                      onClick={() => setEditing(department)}
                      className="flex w-full items-center gap-3 py-3 text-left"
                    >
                      <span className="min-w-0 flex-1 md:w-[190px] md:flex-none">
                        <span className="block truncate text-[14px] font-medium">
                          {department.name}
                        </span>
                        <span className="mt-0.5 block truncate font-mono text-[11px] text-muted md:hidden">
                          {department.owner || "no owner"} · {department.code || "no code"}
                        </span>
                      </span>
                      <span className="hidden w-[130px] shrink-0 truncate font-mono text-[11.5px] text-muted md:block">
                        {department.owner || "no owner"}
                      </span>
                      <span className="hidden min-w-0 flex-1 truncate font-mono text-[11.5px] text-muted md:block">
                        {department.code || "no code"}
                      </span>
                      <span className="shrink-0 font-mono text-[11px] text-muted">
                        {count} {count === 1 ? "objective" : "objectives"}
                      </span>
                      <EllipsisVertical size={14} className="shrink-0 text-muted/60" />
                    </button>
                  );
                })
              )}
            </div>

            <Button type="button" onClick={() => setEditing("new")} className="mt-4">
              <Plus size={14} /> Add department
            </Button>

          </>
        )}
      </div>
    </div>
  );
}

export function DepartmentSwitcher({
  onManage,
  onManageCompanies,
}: {
  onManage?: () => void;
  onManageCompanies?: () => void;
}) {
  const departments = usePlan((state) => getDepartments(state.doc));
  const active = usePlan((state) => state.activeDepartment);
  const role = usePlan((state) => state.role);
  const setActive = usePlan((state) => state.setActiveDepartment);
  const [open, setOpen] = useState(false);

  const current = departments.find((department) => department.id === active);
  const text = current?.name ?? "All departments";
  const isAdmin = role?.kind === "admin";
  const isCeo = role?.kind === "ceo";
  const canManage = isAdmin || isCeo;

  const pick = (id: string | null) => {
    setActive(id);
    setOpen(false);
  };

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="flex min-w-0 items-center gap-1 text-[13px] font-semibold tracking-[-0.01em]"
        aria-label="Choose department"
      >
        <span className="truncate">{text}</span>
        <EllipsisVertical size={13} className="shrink-0 text-muted" />
      </button>

      {open ? (
        <div
          className="fixed inset-0 z-[70] flex items-start justify-center bg-ink/25 px-4 pt-16"
          onClick={() => setOpen(false)}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-label="Departments"
            className="max-h-[80vh] w-full max-w-[380px] overflow-y-auto rounded-[4px] border border-rule bg-sheet px-2 py-2 shadow-[0_16px_50px_rgba(21,24,26,0.2)]"
            onClick={(event) => event.stopPropagation()}
          >
            <p className="px-2 pb-1 pt-1 font-mono text-[10px] uppercase tracking-[0.04em] text-muted">
              View
            </p>
            {canManage ? (
              <button
                type="button"
                onClick={() => pick(null)}
                className="flex w-full items-center gap-2 rounded-[2px] px-2 py-2 text-left hover:bg-paper"
              >
                <span className="flex-1 text-[14px]">All departments</span>
                {active === null ? <Check size={14} /> : null}
              </button>
            ) : null}

            {departments.map((department) => {
              const editable = canEditDepartment(role, department.id);
              return (
                <button
                  key={department.id}
                  type="button"
                  onClick={() => pick(department.id)}
                  className="flex w-full items-center gap-2 rounded-[2px] px-2 py-2 text-left hover:bg-paper"
                >
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-[14px]">{department.name}</span>
                    <span className="block font-mono text-[10.5px] text-muted">
                      {department.owner || "no owner"}
                    </span>
                  </span>
                  {!editable ? <Lock size={12} className="text-muted/60" /> : null}
                  {active === department.id ? <Check size={14} /> : null}
                </button>
              );
            })}

            {isAdmin && onManage ? (
              <button
                type="button"
                onClick={() => {
                  setOpen(false);
                  onManage();
                }}
                className="mt-1 flex w-full items-center gap-2 border-t border-rule px-2 py-3 text-left text-[12.5px] text-muted hover:text-ink"
              >
                <Plus size={13} /> Manage departments
              </button>
            ) : null}

            {canManage && onManageCompanies ? (
              <button
                type="button"
                onClick={() => {
                  setOpen(false);
                  onManageCompanies();
                }}
                className="flex w-full items-center gap-2 border-t border-rule px-2 py-3 text-left text-[12.5px] text-muted hover:text-ink"
              >
                <Plus size={13} /> Company objectives
              </button>
            ) : null}

            <button
              type="button"
              onClick={() => {
                window.localStorage.removeItem(PASS_KEY);
                window.location.reload();
              }}
              className="flex w-full items-center gap-2 border-t border-rule px-2 py-3 text-left text-muted hover:text-ink"
            >
              <LogOut size={13} className="shrink-0" />
              <span>
                <span className="block text-[12.5px]">Sign out</span>
                <span className="block text-[10.5px] text-muted">
                  Clears the passcode from this device
                </span>
              </span>
            </button>
          </div>
        </div>
      ) : null}
    </>
  );
}
