import { get, put } from "@vercel/blob";
import type { PlanDoc } from "@/lib/types";

export type PlanIndex = { liveYear: number; years: number[] };

const INDEX_PATH = "plans/index.json";
const LEGACY_PATH = "plan.json";

export const planPath = (year: number) => `plans/${year}.json`;

async function readJson<T>(pathname: string): Promise<T | null> {
  try {
    const result = await get(pathname, { access: "private", useCache: false });
    if (!result || result.statusCode !== 200) return null;
    const text = await new Response(result.stream).text();
    return JSON.parse(text) as T;
  } catch (error) {
    const message = error instanceof Error ? error.message : "";
    if (message.toLowerCase().includes("not found")) return null;
    throw error;
  }
}

async function writeJson(pathname: string, value: unknown) {
  await put(pathname, JSON.stringify(value), {
    access: "private",
    contentType: "application/json",
    addRandomSuffix: false,
    allowOverwrite: true,
  });
}

/** Reads the year index, migrating a single legacy plan.json on first use. */
export async function readIndex(): Promise<PlanIndex> {
  const index = await readJson<PlanIndex>(INDEX_PATH);
  if (index) return index;

  const legacy = await readJson<PlanDoc>(LEGACY_PATH);
  if (legacy) {
    const migrated: PlanIndex = { liveYear: legacy.year, years: [legacy.year] };
    await writeJson(planPath(legacy.year), legacy);
    await writeJson(INDEX_PATH, migrated);
    return migrated;
  }

  return { liveYear: new Date().getFullYear(), years: [] };
}

export async function writeIndex(index: PlanIndex) {
  await writeJson(INDEX_PATH, index);
}

export async function readPlan(year: number): Promise<PlanDoc | null> {
  return readJson<PlanDoc>(planPath(year));
}

export async function writePlan(doc: PlanDoc) {
  await writeJson(planPath(doc.year), doc);
}

export type Role =
  | { kind: "admin" }
  | { kind: "ceo"; departmentId: string }
  | { kind: "department"; departmentId: string };

export function resolveRole(request: Request, doc: PlanDoc | null): Role | null {
  const given = request.headers.get("x-plan-passcode") ?? "";
  if (!given) return null;

  const admin = process.env.PLAN_PASSCODE;
  if (admin && given === admin) return { kind: "admin" };

  const department = (doc?.departments ?? []).find(
    (item) => item.code && item.code === given,
  );
  if (!department) return null;
  return department.ceo
    ? { kind: "ceo", departmentId: department.id }
    : { kind: "department", departmentId: department.id };
}

export function withinScope(
  current: PlanDoc,
  next: PlanDoc,
  role: Role,
): boolean {
  // The CEO owns the company objectives and the year statement; admins own
  // the department list but must not change either.
  if (role.kind === "admin") {
    return (
      JSON.stringify(current.companyObjectives ?? []) ===
        JSON.stringify(next.companyObjectives ?? []) &&
      JSON.stringify(current.companyStatement ?? "") ===
        JSON.stringify(next.companyStatement ?? "")
    );
  }
  if (role.kind === "ceo") {
    return (
      JSON.stringify(current.departments ?? []) ===
      JSON.stringify(next.departments ?? [])
    );
  }

  const departmentId = role.departmentId;
  const shared: (keyof PlanDoc)[] = [
    "version",
    "year",
    "title",
    "companyObjectives",
    "companyStatement",
    "milestones",
    "fixed",
    "settings",
  ];
  for (const key of shared) {
    if (JSON.stringify(current[key]) !== JSON.stringify(next[key])) return false;
  }

  const withoutOwnCompanyList = (doc: PlanDoc) =>
    (doc.departments ?? []).map((department) =>
      department.id === departmentId ? { ...department, companyIds: undefined } : department,
    );
  if (
    JSON.stringify(withoutOwnCompanyList(current)) !==
    JSON.stringify(withoutOwnCompanyList(next))
  ) {
    return false;
  }

  const own = (next.departments ?? []).find((item) => item.id === departmentId);
  const validCompanyIds = new Set((next.companyObjectives ?? []).map((item) => item.id));
  if (own?.companyIds?.some((id) => !validCompanyIds.has(id))) return false;

  const mine = (objective: { departmentId?: string }) =>
    objective.departmentId === departmentId;
  const others = (doc: PlanDoc) =>
    doc.objectives.filter((objective) => !mine(objective));
  return JSON.stringify(others(current)) === JSON.stringify(others(next));
}

export function isPlan(value: unknown): value is PlanDoc {
  if (!value || typeof value !== "object") return false;
  const doc = value as Partial<PlanDoc>;
  return (
    doc.version === 1 &&
    typeof doc.year === "number" &&
    typeof doc.updatedAt === "string" &&
    Array.isArray(doc.objectives) &&
    (doc.departments === undefined || Array.isArray(doc.departments)) &&
    Array.isArray(doc.bau) &&
    Array.isArray(doc.milestones) &&
    Array.isArray(doc.fixed)
  );
}
