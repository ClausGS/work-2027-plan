import { COMPANY_COLORS } from "./colors";
import type { CompanyObjective, Objective, PlanDoc } from "./types";

export const UNASSIGNED_COMPANY: CompanyObjective = {
  id: "unassigned",
  title: "Unassigned team objectives",
  color: "graphite",
};

export interface CompanyGroup {
  company: CompanyObjective;
  objectives: Objective[];
}

/**
 * Colour is owned by the company objective. Everything below it inherits the
 * company palette, so a team objective can never set or change a colour.
 */
export function objectivePalette(
  doc: PlanDoc,
  objective?: Objective,
): { label: string; base: string; soft: string; deep: string } {
  const company = (doc.companyObjectives ?? []).find(
    (item) => item.id === objective?.companyId,
  );
  return COMPANY_COLORS[company?.color ?? "graphite"];
}

export function getCompanyGroups(
  doc: PlanDoc,
  options?: { hideEmpty?: boolean; keep?: string[] },
): CompanyGroup[] {
  const companies = doc.companyObjectives ?? [];
  const groups: CompanyGroup[] = companies.map((company) => ({
    company,
    objectives: doc.objectives.filter((objective) => objective.companyId === company.id),
  }));

  const unassigned = doc.objectives.filter(
    (objective) => !companies.some((company) => company.id === objective.companyId),
  );

  if (unassigned.length > 0 || companies.length === 0) {
    groups.push({ company: UNASSIGNED_COMPANY, objectives: unassigned });
  }

  if (!options?.hideEmpty) return groups;
  const keep = new Set(options.keep ?? []);
  return groups.filter(
    (group) => group.objectives.length > 0 || keep.has(group.company.id),
  );
}
