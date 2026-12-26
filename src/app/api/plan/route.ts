import { get, put } from "@vercel/blob";
import type { PlanDoc } from "@/lib/types";

const PATHNAME = "plan.json";

function json(data: unknown, status = 200) {
  return Response.json(data, {
    status,
    headers: { "cache-control": "no-store" },
  });
}

type Role =
  | { kind: "admin" }
  | { kind: "department"; departmentId: string };

/** The admin passcode opens everything; a department code opens its own work. */
function resolveRole(request: Request, doc: PlanDoc | null): Role | null {
  const given = request.headers.get("x-plan-passcode") ?? "";
  if (!given) return null;

  const admin = process.env.PLAN_PASSCODE;
  if (admin && given === admin) return { kind: "admin" };

  const department = (doc?.departments ?? []).find(
    (item) => item.code && item.code === given,
  );
  return department ? { kind: "department", departmentId: department.id } : null;
}

/** A department may only change its own objectives. */
function withinScope(current: PlanDoc, next: PlanDoc, departmentId: string): boolean {
  const shared: (keyof PlanDoc)[] = [
    "version",
    "year",
    "title",
    "companyObjectives",
    "milestones",
    "fixed",
    "settings",
  ];
  for (const key of shared) {
    if (JSON.stringify(current[key]) !== JSON.stringify(next[key])) return false;
  }

  // A department may only change which company objectives it follows; every
  // other field of the department record stays under admin control.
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
  const others = (doc: PlanDoc) => doc.objectives.filter((objective) => !mine(objective));
  return JSON.stringify(others(current)) === JSON.stringify(others(next));
}

async function readPlan(): Promise<PlanDoc | null> {
  try {
    const result = await get(PATHNAME, { access: "private", useCache: false });
    if (!result || result.statusCode !== 200) return null;
    const text = await new Response(result.stream).text();
    return JSON.parse(text) as PlanDoc;
  } catch (error) {
    // A missing blob shows up as a 404 inside the SDK in some versions.
    const message = error instanceof Error ? error.message : "";
    if (message.toLowerCase().includes("not found")) return null;
    throw error;
  }
}

function isPlan(value: unknown): value is PlanDoc {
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

export async function GET(request: Request) {
  let doc: PlanDoc | null;
  try {
    doc = await readPlan();
  } catch (error) {
    console.error("plan read failed", error);
    return json({ error: "storage unavailable" }, 503);
  }

  const role = resolveRole(request, doc);
  if (!role) return json({ error: "unauthorised" }, 401);

  return json({ doc, role });
}

export async function PUT(request: Request) {
  let current: PlanDoc | null;
  try {
    current = await readPlan();
  } catch (error) {
    console.error("plan read failed", error);
    return json({ error: "storage unavailable" }, 503);
  }

  const role = resolveRole(request, current);
  if (!role) return json({ error: "unauthorised" }, 401);

  let body: { doc?: unknown };
  try {
    body = await request.json();
  } catch {
    return json({ error: "invalid json" }, 400);
  }

  if (!isPlan(body.doc)) return json({ error: "invalid plan" }, 400);

  if (role.kind === "department") {
    if (!current) return json({ error: "invalid plan" }, 400);
    if (!withinScope(current, body.doc, role.departmentId)) {
      return json({ error: "outside your department" }, 403);
    }
  }

  try {
    await put(PATHNAME, JSON.stringify(body.doc), {
      access: "private",
      contentType: "application/json",
      addRandomSuffix: false,
      allowOverwrite: true,
    });

    return json({ ok: true, updatedAt: body.doc.updatedAt });
  } catch (error) {
    console.error("plan write failed", error);
    return json({ error: "storage unavailable" }, 503);
  }
}
