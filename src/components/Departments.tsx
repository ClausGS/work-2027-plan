"use client";

import { useState } from "react";
import { Check, EllipsisVertical, Lock, Plus, Trash2, X } from "lucide-react";
import clsx from "clsx";
import { usePlan } from "@/lib/store";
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
    <div className="px-4 pb-5 pt-1">
      <div className="flex items-center gap-2">
        <h2 className="text-[16px] font-semibold">
          {existing ? "Edit department" : "New department"}
        </h2>
        <button
          type="button"
          onClick={onClose}
          aria-label="Close"
          className="ml-auto p-1 text-muted"
        >
          <X size={16} />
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
          className={`${inputClass} h-11`}
        />
      </label>

      <label className="mt-3 block">
        <span className="mb-1 block font-mono text-[10px] uppercase tracking-[0.04em] text-muted">
          Owner
        </span>
        <input
          value={owner}
          onChange={(event) => setOwner(event.target.value)}
          placeholder="Who leads this department"
          className={`${inputClass} h-11`}
        />
      </label>

      <label className="mt-3 block">
        <span className="mb-1 block font-mono text-[10px] uppercase tracking-[0.04em] text-muted">
          Passcode
        </span>
        <div className="flex gap-1.5">
          <input
            value={code}
            onChange={(event) => setCode(event.target.value)}
            placeholder={slugCode(name || "department")}
            className={`${inputClass} h-11 font-mono text-[13px]`}
          />
          <Button
            type="button"
            onClick={() => setCode(slugCode(name || "department"))}
            className="shrink-0"
          >
            Generate
          </Button>
        </div>
        <span className="mt-1 block text-[11px] text-muted">
          This code unlocks the department in edit mode. Leave empty to use the generated one.
        </span>
      </label>

      <div className="mt-5 flex gap-2">
        <Button type="button" variant="primary" onClick={save} disabled={!name.trim()}>
          Save
        </Button>
        <Button type="button" onClick={onClose}>
          Cancel
        </Button>
      </div>

      {existing ? (
        <button
          type="button"
          onClick={remove}
          className={clsx(
            "mt-5 flex w-full items-center justify-center gap-1.5 border-t border-rule pt-3 text-[12.5px]",
            confirmDelete ? "text-accent" : "text-muted",
          )}
        >
          <Trash2 size={13} />
          {confirmDelete
            ? "Tap again — objectives become unassigned"
            : "Delete department"}
        </button>
      ) : null}
    </div>
  );
}

function Manager({ onClose }: { onClose: () => void }) {
  const departments = usePlan((state) => getDepartments(state.doc));
  const [editing, setEditing] = useState<Department | "new" | null>(null);

  return (
    <div>
      {editing ? (
        <DepartmentForm department={editing} onClose={() => setEditing(null)} />
      ) : (
        <div className="px-4 pb-5 pt-1">
          <div className="flex items-center gap-2">
            <h2 className="text-[16px] font-semibold">Departments</h2>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close"
              className="ml-auto p-1 text-muted"
            >
              <X size={16} />
            </button>
          </div>

          <div className="mt-3 divide-y divide-rule/70 border-y border-rule/70">
            {departments.length === 0 ? (
              <p className="py-3 text-[12.5px] text-muted">No departments yet.</p>
            ) : (
              departments.map((department) => (
                <button
                  key={department.id}
                  type="button"
                  onClick={() => setEditing(department)}
                  className="flex w-full items-center gap-3 py-2.5 text-left"
                >
                  <span className="min-w-0 flex-1">
                    <span className="block text-[14px] font-medium">{department.name}</span>
                    <span className="block font-mono text-[11px] text-muted">
                      {department.owner || "no owner"} · {department.code || "no code"}
                    </span>
                  </span>
                  <EllipsisVertical size={14} className="text-muted/60" />
                </button>
              ))
            )}
          </div>

          <Button type="button" onClick={() => setEditing("new")} className="mt-4">
            <Plus size={14} /> Add department
          </Button>
        </div>
      )}
    </div>
  );
}

export function DepartmentSwitcher({ label = "All departments" }: { label?: string }) {
  const departments = usePlan((state) => getDepartments(state.doc));
  const active = usePlan((state) => state.activeDepartment);
  const role = usePlan((state) => state.role);
  const setActive = usePlan((state) => state.setActiveDepartment);
  const [open, setOpen] = useState(false);
  const [managing, setManaging] = useState(false);

  const current = departments.find((department) => department.id === active);
  const text = current?.name ?? label;
  const isAdmin = role?.kind === "admin";

  const pick = (id: string | null) => {
    setActive(id);
    setOpen(false);
    setManaging(false);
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
          onClick={() => {
            setOpen(false);
            setManaging(false);
          }}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-label="Departments"
            className="max-h-[80vh] w-full max-w-[380px] overflow-y-auto rounded-[4px] border border-rule bg-sheet shadow-[0_16px_50px_rgba(21,24,26,0.2)]"
            onClick={(event) => event.stopPropagation()}
          >
            {managing ? (
              <Manager onClose={() => setManaging(false)} />
            ) : (
              <div className="px-2 py-2">
                <p className="px-2 pb-1 pt-1 font-mono text-[10px] uppercase tracking-[0.04em] text-muted">
                  View
                </p>
                <button
                  type="button"
                  onClick={() => pick(null)}
                  className="flex w-full items-center gap-2 rounded-[2px] px-2 py-2 text-left hover:bg-paper"
                >
                  <span className="flex-1 text-[14px]">All departments</span>
                  {active === null ? <Check size={14} /> : null}
                </button>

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

                {isAdmin ? (
                  <button
                    type="button"
                    onClick={() => setManaging(true)}
                    className="mt-1 flex w-full items-center gap-2 border-t border-rule px-2 py-3 text-left text-[12.5px] text-muted hover:text-ink"
                  >
                    <Plus size={13} /> Manage departments
                  </button>
                ) : null}
              </div>
            )}
          </div>
        </div>
      ) : null}
    </>
  );
}
