import { get, put } from "@vercel/blob";
import type { PlanDoc } from "@/lib/types";

const PATHNAME = "plan.json";

function json(data: unknown, status = 200) {
  return Response.json(data, {
    status,
    headers: { "cache-control": "no-store" },
  });
}

function authorised(request: Request): boolean {
  const expected = process.env.PLAN_PASSCODE;
  if (!expected) return false;
  const given = request.headers.get("x-plan-passcode") ?? "";
  return given.length > 0 && given === expected;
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
    Array.isArray(doc.bau) &&
    Array.isArray(doc.milestones) &&
    Array.isArray(doc.fixed)
  );
}

export async function GET(request: Request) {
  if (!authorised(request)) return json({ error: "unauthorised" }, 401);
  try {
    const doc = await readPlan();
    return json({ doc });
  } catch (error) {
    console.error("plan read failed", error);
    return json({ error: "storage unavailable" }, 503);
  }
}

export async function PUT(request: Request) {
  if (!authorised(request)) return json({ error: "unauthorised" }, 401);

  let body: { doc?: unknown };
  try {
    body = await request.json();
  } catch {
    return json({ error: "invalid json" }, 400);
  }

  if (!isPlan(body.doc)) return json({ error: "invalid plan" }, 400);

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
