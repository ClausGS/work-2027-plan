import {
  isPlan,
  readIndex,
  readPlan,
  resolveRole,
  withinScope,
  writePlan,
} from "@/lib/server/planStore";
import type { PlanIndex } from "@/lib/server/planStore";
import type { PlanDoc } from "@/lib/types";

function json(data: unknown, status = 200) {
  return Response.json(data, {
    status,
    headers: { "cache-control": "no-store" },
  });
}

function requestedYear(request: Request, index: PlanIndex): number {
  const raw = new URL(request.url).searchParams.get("year");
  const year = Number(raw);
  if (Number.isFinite(year) && index.years.includes(year)) return year;
  return index.liveYear;
}

export async function GET(request: Request) {
  try {
    const index = await readIndex();
    const year = requestedYear(request, index);
    const doc = await readPlan(year);
    const role = resolveRole(request, doc);
    if (!role) return json({ error: "unauthorised" }, 401);
    return json({ doc, role, liveYear: index.liveYear, years: index.years });
  } catch (error) {
    console.error("plan read failed", error);
    return json({ error: "storage unavailable" }, 503);
  }
}

export async function PUT(request: Request) {
  let index: PlanIndex;
  try {
    index = await readIndex();
  } catch (error) {
    console.error("plan read failed", error);
    return json({ error: "storage unavailable" }, 503);
  }

  const year = requestedYear(request, index);
  let current: PlanDoc | null;
  try {
    current = await readPlan(year);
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
  if (body.doc.year !== year) return json({ error: "wrong year" }, 400);

  if (role.kind === "department") {
    if (year !== index.liveYear) {
      return json({ error: "this year is a reference" }, 403);
    }
    if (!current) return json({ error: "invalid plan" }, 400);
    if (!withinScope(current, body.doc, role.departmentId)) {
      return json({ error: "outside your department" }, 403);
    }
  }

  try {
    await writePlan(body.doc);
    return json({ ok: true, updatedAt: body.doc.updatedAt });
  } catch (error) {
    console.error("plan write failed", error);
    return json({ error: "storage unavailable" }, 503);
  }
}
