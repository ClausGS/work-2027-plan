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
  const year = usePlan((state) => state.doc.year);
  const statement = usePlan((state) => state.doc.companyStatement);
  const update = usePlan((state) => state.update);
  const role = usePlan((state) => state.role);
  const canEdit = role?.kind === "ceo";
  const [editing, setEditing] = useState<CompanyObjective | "new" | null>(null);

  return (
    <div className="h-full overflow-y-auto bg-paper">
      <div className="mx-auto max-w-[1240px] px-5 py-7 md:px-8 md:py-9">
        <div className="flex items-start gap-3 border-b border-ink/20 pb-4">
          <div className="min-w-0 flex-1">
            <h1 className="text-[24px] font-semibold leading-none tracking-[-0.03em]">
              Company OKRs {year}
            </h1>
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

        <div className="mt-4">
          {canEdit ? (
            <>
              <p className="font-mono text-[9px] uppercase tracking-[0.04em] text-muted">
                overall statement for {year}
              </p>
              <textarea
                rows={3}
                value={statement ?? ""}
                aria-label={`Overall statement for ${year}`}
                placeholder={`Write the overall ambition for SBN in ${year} — the few sentences that frame the year.`}
                onChange={(event) =>
                  update((draft) => {
                    draft.companyStatement = event.target.value;
                  })
                }
                className="mt-1 w-full resize-y border border-rule bg-sheet px-3 py-2.5 text-[13.5px] leading-relaxed text-ink placeholder:text-muted/40 focus:border-ink/40 focus:outline-none"
              />
            </>
          ) : statement?.trim() ? (
            <>
              <p className="font-mono text-[9px] uppercase tracking-[0.04em] text-muted">
                overall statement
              </p>
              <p className="mt-1 max-w-[80ch] whitespace-pre-wrap text-[13.5px] leading-relaxed text-muted">
                {statement}
              </p>
            </>
          ) : (
            <p className="text-[12.5px] text-muted/50">
              No overall statement for {year} yet.
            </p>
          )}
        </div>

        {editing ? (
          <CompanyForm company={editing} onClose={() => setEditing(null)} />
        ) : (
          <>
            <div className="mt-5 space-y-5">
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
                    <section
                      key={company.id}
                      className="border-l-[6px]"
                      style={{ borderColor: palette.base }}
                    >
                      <div
                        className="flex items-center gap-2 px-4 py-2.5"
                        style={{ backgroundColor: palette.soft }}
                      >
                        <span
                          className="shrink-0 font-mono text-[9.5px] font-medium uppercase tracking-[0.04em]"
                          style={{ color: palette.deep }}
                        >
                          company objective
                        </span>
                        {canEdit ? (
                          <button
                            type="button"
                            onClick={() => setEditing(company)}
                            className="min-w-0 flex-1 break-words text-left text-[20px] font-semibold tracking-[-0.02em] hover:opacity-80"
                            style={{ color: palette.deep }}
                          >
                            {company.title}
                          </button>
                        ) : (
                          <h2
                            className="min-w-0 flex-1 break-words text-[20px] font-semibold tracking-[-0.02em]"
                            style={{ color: palette.deep }}
                          >
                            {company.title}
                          </h2>
                        )}
                        <span
                          className="ml-auto shrink-0 font-mono text-[10.5px]"
                          style={{ color: palette.deep }}
                        >
                          {count} department {count === 1 ? "objective" : "objectives"}
                        </span>
                        {canEdit ? (
                          <button
                            type="button"
                            onClick={() => setEditing(company)}
                            aria-label={`Edit ${company.title}`}
                            className="shrink-0 p-1 hover:opacity-70"
                            style={{ color: palette.deep }}
                          >
                            <EllipsisVertical size={14} />
                          </button>
                        ) : null}
                      </div>

                      <div className="grid border-t border-rule/60 md:grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)]">
                        <div className="px-4 py-3">
                          <p className="font-mono text-[9px] uppercase tracking-[0.04em] text-muted">
                            key results
                          </p>
                          <div className="mt-1 divide-y divide-rule/50">
                            {keyResults.map((kr, index) => (
                              <div key={kr.id} className="py-2">
                                <div className="flex items-start gap-2">
                                  <span className="mt-1.5 w-3 shrink-0 font-mono text-[10px] text-muted">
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
                                      className="h-8 min-w-0 flex-1 border-b border-rule bg-transparent px-1 text-[14.5px] font-semibold text-ink placeholder:font-normal placeholder:text-muted/50 focus:border-ink/40 focus:outline-none"
                                    />
                                  ) : (
                                    <p className="min-w-0 flex-1 px-1 py-1 text-[14.5px] font-semibold leading-snug">
                                      {kr.title || (
                                        <span className="font-normal text-muted/50">
                                          No measure yet
                                        </span>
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
                                            item.keyResults = (
                                              item.keyResults ?? []
                                            ).filter((entry) => entry.id !== kr.id);
                                          }
                                        })
                                      }
                                      className="shrink-0 p-1 text-muted/60 hover:text-accent"
                                    >
                                      <X size={13} />
                                    </button>
                                  ) : null}
                                </div>
                                <div className="pl-5">
                                  {canEdit ? (
                                    <textarea
                                      rows={1}
                                      value={kr.description ?? ""}
                                      aria-label={`Description for key result ${index + 1}`}
                                      placeholder="Add a comment about this key result"
                                      onChange={(event) =>
                                        update((draft) => {
                                          const item = (draft.companyObjectives ?? []).find(
                                            (entry) => entry.id === company.id,
                                          );
                                          const target = item?.keyResults?.find(
                                            (entry) => entry.id === kr.id,
                                          );
                                          if (target) target.description = event.target.value;
                                        })
                                      }
                                      className="mt-1 w-full resize-y border-b border-rule/40 bg-transparent px-1 py-1 text-[12px] leading-relaxed text-muted placeholder:text-muted/40 focus:border-ink/30 focus:outline-none"
                                    />
                                  ) : kr.description ? (
                                    <p className="mt-1 whitespace-pre-wrap px-1 text-[12px] leading-relaxed text-muted">
                                      {kr.description}
                                    </p>
                                  ) : null}
                                </div>
                              </div>
                            ))}
                            {keyResults.length === 0 ? (
                              <p className="py-2 text-[12.5px] text-muted">
                                No key results yet.
                              </p>
                            ) : null}
                          </div>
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
                              className="flex items-center gap-1 pt-2 text-[11.5px] text-muted hover:text-ink"
                            >
                              <Plus size={12} /> Add key result
                            </button>
                          ) : null}
                        </div>

                        <div className="border-t border-rule/60 px-4 py-3 md:border-l md:border-t-0">
                          <p className="font-mono text-[9px] uppercase tracking-[0.04em] text-muted">
                            description
                          </p>
                          {canEdit ? (
                            <textarea
                              rows={6}
                              value={company.description ?? ""}
                              aria-label={`Description for ${company.title}`}
                              placeholder="Why this matters, how it connects to the strategy, or what good looks like."
                              onChange={(event) =>
                                update((draft) => {
                                  const item = (draft.companyObjectives ?? []).find(
                                    (entry) => entry.id === company.id,
                                  );
                                  if (item) item.description = event.target.value;
                                })
                              }
                              className="mt-1 w-full resize-y border border-rule bg-sheet px-2.5 py-2 text-[12.5px] leading-relaxed text-ink placeholder:text-muted/40 focus:border-ink/40 focus:outline-none"
                            />
                          ) : company.description ? (
                            <p className="mt-1 whitespace-pre-wrap text-[12.5px] leading-relaxed text-muted">
                              {company.description}
                            </p>
                          ) : (
                            <p className="mt-1 text-[12px] text-muted/50">
                              No description yet.
                            </p>
                          )}
                        </div>
                      </div>
                    </section>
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
