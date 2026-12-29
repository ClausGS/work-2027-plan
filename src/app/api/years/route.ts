import {
  readIndex,
  readPlan,
  resolveRole,
  writeIndex,
  writePlan,
} from "@/lib/server/planStore";
import type { PlanDoc } from "@/lib/types";

function json(data: unknown, status = 200) {
  return Response.json(data, {
    status,
    headers: { "cache-control": "no-store" },
  });
}

export async function GET(request: Request) {
  try {
    const index = await readIndex();
    const live = await readPlan(index.liveYear);
    if (!resolveRole(request, live)) return json({ error: "unauthorised" }, 401);
    return json(index);
  } catch (error) {
    console.error("years read failed", error);
    return json({ error: "storage unavailable" }, 503);
  }
}

export async function POST(request: Request) {
  let body: { action?: string; year?: number };
  try {
    body = await request.json();
  } catch {
    return json({ error: "invalid json" }, 400);
  }

  try {
    const index = await readIndex();
    const live = await readPlan(index.liveYear);
    const role = resolveRole(request, live);
    if (!role) return json({ error: "unauthorised" }, 401);
    if (role.kind === "department") return json({ error: "admin only" }, 403);

    if (body.action === "make-live") {
      const year = Number(body.year);
      if (!index.years.includes(year)) return json({ error: "unknown year" }, 400);
      const next = { ...index, liveYear: year };
      await writeIndex(next);
      return json(next);
    }

    if (body.action === "start") {
      const year = Number(body.year);
      if (!Number.isFinite(year) || index.years.includes(year)) {
        return json({ error: "year already exists" }, 400);
      }
      if (!live) return json({ error: "no live plan to copy from" }, 409);

      const doc: PlanDoc = {
        version: 1,
        year,
        title: live.title,
        updatedAt: new Date().toISOString(),
        companyObjectives: [],
        departments: (live.departments ?? []).map((department) => ({
          ...department,
          companyIds: [],
        })),
        objectives: [],
        bau: [],
        milestones: [],
        fixed: [],
        settings: live.settings,
      };
      await writePlan(doc);
      const next = {
        liveYear: index.liveYear,
        years: [...index.years, year].sort((a, b) => a - b),
      };
      await writeIndex(next);
      return json({ ...next, created: year });
    }

    return json({ error: "unknown action" }, 400);
  } catch (error) {
    console.error("years write failed", error);
    return json({ error: "storage unavailable" }, 503);
  }
}
