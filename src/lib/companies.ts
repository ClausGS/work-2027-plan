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

export function getCompanyGroups(doc: PlanDoc): CompanyGroup[] {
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

  return groups;
}
