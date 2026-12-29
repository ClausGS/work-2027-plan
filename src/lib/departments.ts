import type { Department, Objective, PlanDoc } from "./types";

export type AuthRole =
  | { kind: "admin" }
  | { kind: "ceo"; departmentId: string }
  | { kind: "department"; departmentId: string }
  | null;

export function getDepartments(doc: PlanDoc): Department[] {
  return doc.departments ?? [];
}

export function findDepartment(doc: PlanDoc, id?: string): Department | undefined {
  if (!id) return undefined;
  return getDepartments(doc).find((department) => department.id === id);
}

export function departmentOf(
  doc: PlanDoc,
  objective?: Objective,
): Department | undefined {
  return findDepartment(doc, objective?.departmentId);
}

export function canEditDepartment(
  role: AuthRole,
  departmentId?: string,
): boolean {
  if (!role) return false;
  if (role.kind === "admin" || role.kind === "ceo") return true;
  return Boolean(departmentId) && role.departmentId === departmentId;
}

/** A copy of the plan holding only one department's objectives. */
export function filterDocByDepartment(
  doc: PlanDoc,
  departmentId: string | null,
): PlanDoc {
  if (!departmentId) return doc;
  return {
    ...doc,
    objectives: doc.objectives.filter(
      (objective) => objective.departmentId === departmentId,
    ),
  };
}
