"use client";

import { useState } from "react";
import { EllipsisVertical, Plus, Trash2, X } from "lucide-react";
import clsx from "clsx";
import { usePlan } from "@/lib/store";
import { COMPANY_COLORS, COMPANY_COLOR_ORDER } from "@/lib/colors";
import type { CompanyColor, CompanyObjective } from "@/lib/types";
import { Button, inputClass } from "./ui";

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

export function CompanyObjectivesPage({ onClose }: { onClose?: () => void }) {
  const companies = usePlan((state) => state.doc.companyObjectives ?? []);
  const objectives = usePlan((state) => state.doc.objectives);
  const update = usePlan((state) => state.update);
  const role = usePlan((state) => state.role);
  const canEdit = role?.kind === "ceo";
  const [editing, setEditing] = useState<CompanyObjective | "new" | null>(null);

  return (
    <div className="h-full overflow-y-auto bg-paper">
      <div className="mx-auto max-w-[820px] px-4 py-6 md:px-8 md:py-9">
        <div className="flex items-start gap-3 border-b border-ink/20 pb-4">
          <div className="min-w-0">
            <h1 className="text-[24px] font-semibold leading-none tracking-[-0.03em]">
              Company objectives
            </h1>
            <p className="mt-2 max-w-[62ch] text-[12.5px] leading-relaxed text-muted">
              The company-wide outcomes set by the CEO. Every department objective rolls up
              to one of these, and each carries its own key results.
              {canEdit ? null : " Read only — only the CEO department can change them."}
            </p>
          </div>
          {onClose ? (
            <button
              type="button"
              onClick={onClose}
              aria-label="Close company objectives"
              className="ml-auto flex size-9 shrink-0 items-center justify-center border border-rule text-muted"
            >
              <X size={16} />
            </button>
          ) : null}
        </div>

        {editing ? (
          <CompanyForm company={editing} onClose={() => setEditing(null)} />
        ) : (
          <>
            <div className="mt-5 divide-y divide-rule/70 border-y border-rule/70">
              {companies.length === 0 ? (
                <p className="py-3 text-[12.5px] text-muted">No company objectives yet.</p>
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
                        {canEdit ? (
                          <button
                            type="button"
                            onClick={() => setEditing(company)}
                            className="min-w-0 flex-1 break-words text-left text-[14px] font-medium hover:text-ink/70"
                          >
                            {company.title}
                          </button>
                        ) : (
                          <span className="min-w-0 flex-1 break-words text-[14px] font-medium">
                            {company.title}
                          </span>
                        )}
                        <span className="shrink-0 font-mono text-[11px] text-muted">
                          {count} department {count === 1 ? "objective" : "objectives"}
                        </span>
                        {canEdit ? (
                          <button
                            type="button"
                            onClick={() => setEditing(company)}
                            aria-label={`Edit ${company.title}`}
                            className="shrink-0 p-1 text-muted/60 hover:text-ink"
                          >
                            <EllipsisVertical size={14} />
                          </button>
                        ) : null}
                      </div>

                      <div className="mt-1.5 space-y-1 pl-6">
                        {keyResults.map((kr, index) => (
                          <div key={kr.id} className="flex items-center gap-1.5">
                            <span className="w-3 shrink-0 font-mono text-[10px] text-muted">
                              {index + 1}
                            </span>
                            {canEdit ? (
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
                            ) : (
                              <p className="min-w-0 flex-1 border-b border-rule px-1 py-1.5 text-[12.5px] leading-relaxed">
                                {kr.title || (
                                  <span className="text-muted/50">No measure yet</span>
                                )}
                              </p>
                            )}
                            {canEdit ? (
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
                            ) : null}
                          </div>
                        ))}
                        {canEdit ? (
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
                        ) : null}
                      </div>
                    </div>
                  );
                })
              )}
            </div>

            {canEdit ? (
              <Button type="button" onClick={() => setEditing("new")} className="mt-4">
                <Plus size={14} /> Add company objective
              </Button>
            ) : null}
          </>
        )}
      </div>
    </div>
  );
}
