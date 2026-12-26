"use client";

import { useState } from "react";
import { Check, EllipsisVertical, Lock, Plus, Trash2, X } from "lucide-react";
import clsx from "clsx";
import { PASS_KEY, usePlan } from "@/lib/store";
import { canEditDepartment, getDepartments } from "@/lib/departments";
import { COMPANY_COLORS, COMPANY_COLOR_ORDER } from "@/lib/colors";
import type { CompanyColor, CompanyObjective, Department } from "@/lib/types";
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

function CompanyForm({
  company,
  onClose,
}: {
  company: CompanyObjective | "new";
  onClose: () => void;
}) {
  const update = usePlan((state) => state.update);
  const existing = company === "new" ? null : company;
  const [title, setTitle] = useState(existing?.title ?? "");
  const [color, setColor] = useState<CompanyColor>(
    existing?.color ?? COMPANY_COLOR_ORDER[0],
  );
  const [confirmDelete, setConfirmDelete] = useState(false);

  const save = () => {
    const clean = title.trim();
    if (!clean) return;
    update((draft) => {
      draft.companyObjectives ??= [];
      if (existing) {
        const item = draft.companyObjectives.find((entry) => entry.id === existing.id);
        if (item) {
          item.title = clean;
          item.color = color;
        }
      } else {
        draft.companyObjectives.push({ id: crypto.randomUUID(), title: clean, color });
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
      draft.companyObjectives = (draft.companyObjectives ?? []).filter(
        (entry) => entry.id !== existing.id,
      );
      for (const objective of draft.objectives) {
        if (objective.companyId === existing.id) objective.companyId = undefined;
      }
    });
    onClose();
  };

  return (
    <div className="mt-3 border border-rule bg-sheet p-4">
      <div className="flex items-center gap-2">
        <h3 className="text-[14px] font-semibold">
          {existing ? "Edit company objective" : "New company objective"}
        </h3>
        <button
          type="button"
          onClick={onClose}
          aria-label="Close"
          className="ml-auto p-1 text-muted"
        >
          <X size={15} />
        </button>
      </div>

      <label className="mt-3 block">
        <span className="mb-1 block font-mono text-[10px] uppercase tracking-[0.04em] text-muted">
          Title
        </span>
        <input
          autoFocus
          value={title}
          onChange={(event) => setTitle(event.target.value)}
          placeholder="Increase Customer Switching Costs"
          className={`${inputClass} h-10`}
        />
      </label>

      <div className="mt-3">
        <span className="mb-1.5 block font-mono text-[10px] uppercase tracking-[0.04em] text-muted">
          Colour band
        </span>
        <div className="flex flex-wrap items-center gap-2">
          {COMPANY_COLOR_ORDER.map((key) => (
            <button
              key={key}
              type="button"
              aria-label={COMPANY_COLORS[key].label}
              aria-pressed={color === key}
              onClick={() => setColor(key)}
              className="size-7 rounded-[3px] border-2"
              style={{
                backgroundColor: COMPANY_COLORS[key].base,
                borderColor: color === key ? "#15181A" : "transparent",
              }}
            />
          ))}
        </div>
      </div>

      <div className="mt-4 flex flex-wrap gap-2">
        <Button type="button" variant="primary" onClick={save} disabled={!title.trim()}>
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
  const companies = usePlan((state) => state.doc.companyObjectives ?? []);
  const update = usePlan((state) => state.update);
  const [editing, setEditing] = useState<Department | "new" | null>(null);
  const [companyEditing, setCompanyEditing] = useState<CompanyObjective | "new" | null>(
    null,
  );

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

            <div className="mt-10 border-t border-rule pt-6">
              <h2 className="text-[16px] font-semibold">Company objectives</h2>
              <p className="mt-1 max-w-[60ch] text-[12px] leading-relaxed text-muted">
                The company-wide outcomes. Every department objective rolls up to one of
                these, and only admins can change them.
              </p>

              {companyEditing ? (
                <CompanyForm
                  company={companyEditing}
                  onClose={() => setCompanyEditing(null)}
                />
              ) : (
                <>
                  <div className="mt-3 divide-y divide-rule/70 border-y border-rule/70">
                    {companies.length === 0 ? (
                      <p className="py-3 text-[12.5px] text-muted">
                        No company objectives yet.
                      </p>
                    ) : (
                      companies.map((company) => {
                        const count = objectives.filter(
                          (objective) => objective.companyId === company.id,
                        ).length;
                        const palette = COMPANY_COLORS[company.color];
                        const keyResults = company.keyResults ?? [];
                        return (
                          <div key={company.id} className="py-3">
                            <div className="flex items-center gap-3">
                              <span
                                className="size-3 shrink-0 rounded-[2px]"
                                style={{ backgroundColor: palette.base }}
                              />
                              <button
                                type="button"
                                onClick={() => setCompanyEditing(company)}
                                className="min-w-0 flex-1 truncate text-left text-[14px] font-medium hover:text-ink/70"
                              >
                                {company.title}
                              </button>
                              <span className="shrink-0 font-mono text-[11px] text-muted">
                                {count} department{" "}
                                {count === 1 ? "objective" : "objectives"}
                              </span>
                              <button
                                type="button"
                                onClick={() => setCompanyEditing(company)}
                                aria-label={`Edit ${company.title}`}
                                className="shrink-0 p-1 text-muted/60 hover:text-ink"
                              >
                                <EllipsisVertical size={14} />
                              </button>
                            </div>

                            <div className="mt-1.5 space-y-1 pl-6">
                              {keyResults.map((kr, index) => (
                                <div key={kr.id} className="flex items-center gap-1.5">
                                  <span className="w-3 shrink-0 font-mono text-[10px] text-muted">
                                    {index + 1}
                                  </span>
                                  <input
                                    value={kr.title}
                                    aria-label={`Key result ${index + 1}`}
                                    placeholder="The measure and the number"
                                    onChange={(event) =>
                                      update((draft) => {
                                        const item = (draft.companyObjectives ?? []).find(
                                          (entry) => entry.id === company.id,
                                        );
                                        const target = item?.keyResults?.find(
                                          (entry) => entry.id === kr.id,
                                        );
                                        if (target) target.title = event.target.value;
                                      })
                                    }
                                    className="h-8 min-w-0 flex-1 border-b border-rule bg-transparent px-1 text-[12.5px] text-ink placeholder:text-muted/50 focus:border-ink/40 focus:outline-none"
                                  />
                                  <button
                                    type="button"
                                    aria-label="Remove key result"
                                    onClick={() =>
                                      update((draft) => {
                                        const item = (draft.companyObjectives ?? []).find(
                                          (entry) => entry.id === company.id,
                                        );
                                        if (item) {
                                          item.keyResults = (item.keyResults ?? []).filter(
                                            (entry) => entry.id !== kr.id,
                                          );
                                        }
                                      })
                                    }
                                    className="shrink-0 p-1 text-muted/60 hover:text-accent"
                                  >
                                    <X size={13} />
                                  </button>
                                </div>
                              ))}
                              <button
                                type="button"
                                onClick={() =>
                                  update((draft) => {
                                    const item = (draft.companyObjectives ?? []).find(
                                      (entry) => entry.id === company.id,
                                    );
                                    if (!item) return;
                                    item.keyResults ??= [];
                                    item.keyResults.push({
                                      id: crypto.randomUUID(),
                                      title: "",
                                    });
                                  })
                                }
                                className="flex items-center gap-1 pt-0.5 text-[11.5px] text-muted hover:text-ink"
                              >
                                <Plus size={12} /> Add key result
                              </button>
                            </div>
                          </div>
                        );
                      })
                    )}
                  </div>
                  <Button
                    type="button"
                    onClick={() => setCompanyEditing("new")}
                    className="mt-4"
                  >
                    <Plus size={14} /> Add company objective
                  </Button>
                </>
              )}
            </div>
          </>
        )}
      </div>
    </div>
  );
}

export function DepartmentSwitcher({ onManage }: { onManage?: () => void }) {
  const departments = usePlan((state) => getDepartments(state.doc));
  const active = usePlan((state) => state.activeDepartment);
  const role = usePlan((state) => state.role);
  const setActive = usePlan((state) => state.setActiveDepartment);
  const [open, setOpen] = useState(false);

  const current = departments.find((department) => department.id === active);
  const text = current?.name ?? "All departments";
  const isAdmin = role?.kind === "admin";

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
            {isAdmin ? (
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

            <button
              type="button"
              onClick={() => {
                window.localStorage.removeItem(PASS_KEY);
                window.location.reload();
              }}
              className="flex w-full items-center gap-2 border-t border-rule px-2 py-3 text-left text-[12.5px] text-muted hover:text-ink"
            >
              <Lock size={13} /> Lock this device
            </button>
          </div>
        </div>
      ) : null}
    </>
  );
}
