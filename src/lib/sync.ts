import type { AuthRole } from "./departments";
import type { PlanDoc } from "./types";

export type RemoteResult =
  | { status: "ok"; doc: PlanDoc | null; role: AuthRole }
  | { status: "unauthorised" }
  | { status: "error" };

export async function fetchRemote(passcode: string): Promise<RemoteResult> {
  try {
    const response = await fetch("/api/plan", {
      headers: { "x-plan-passcode": passcode },
      cache: "no-store",
    });
    if (response.status === 401) return { status: "unauthorised" };
    if (!response.ok) return { status: "error" };
    const body = (await response.json()) as {
      doc: PlanDoc | null;
      role?: AuthRole;
    };
    return { status: "ok", doc: body.doc ?? null, role: body.role ?? null };
  } catch {
    return { status: "error" };
  }
}

export type PushResult =
  | { status: "ok"; updatedAt: string }
  | { status: "unauthorised" }
  | { status: "error" };

export async function pushRemote(
  passcode: string,
  doc: PlanDoc,
): Promise<PushResult> {
  try {
    const response = await fetch("/api/plan", {
      method: "PUT",
      headers: {
        "x-plan-passcode": passcode,
        "content-type": "application/json",
      },
      body: JSON.stringify({ doc }),
    });

    if (response.status === 401) return { status: "unauthorised" };
    if (!response.ok) return { status: "error" };

    const body = (await response.json()) as { updatedAt: string };
    return { status: "ok", updatedAt: body.updatedAt };
  } catch {
    return { status: "error" };
  }
}
