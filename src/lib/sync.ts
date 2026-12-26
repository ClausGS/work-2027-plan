import type { AuthRole } from "./departments";
import type { PlanDoc } from "./types";

export type RemoteResult =
  | {
      status: "ok";
      doc: PlanDoc | null;
      role: AuthRole;
      liveYear: number | null;
      years: number[];
    }
  | { status: "unauthorised" }
  | { status: "error" };

export async function fetchRemote(
  passcode: string,
  year?: number,
): Promise<RemoteResult> {
  try {
    const response = await fetch(year ? `/api/plan?year=${year}` : "/api/plan", {
      headers: { "x-plan-passcode": passcode },
      cache: "no-store",
    });
    if (response.status === 401) return { status: "unauthorised" };
    if (!response.ok) return { status: "error" };
    const body = (await response.json()) as {
      doc: PlanDoc | null;
      role?: AuthRole;
      liveYear?: number;
      years?: number[];
    };
    return {
      status: "ok",
      doc: body.doc ?? null,
      role: body.role ?? null,
      liveYear: body.liveYear ?? null,
      years: body.years ?? [],
    };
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
    const response = await fetch(`/api/plan?year=${doc.year}`, {
      method: "PUT",
      headers: {
        "x-plan-passcode": passcode,
        "content-type": "application/json",
      },
      body: JSON.stringify({ doc }),
    });

    if (response.status === 401) return { status: "unauthorised" };
    if (response.status === 403) return { status: "error" };
    if (!response.ok) return { status: "error" };

    const body = (await response.json()) as { updatedAt: string };
    return { status: "ok", updatedAt: body.updatedAt };
  } catch {
    return { status: "error" };
  }
}

export type YearsResult =
  | { status: "ok"; liveYear: number; years: number[] }
  | { status: "unauthorised" }
  | { status: "error"; message?: string };

export async function changeYears(
  passcode: string,
  body: { action: "make-live" | "start"; year: number },
): Promise<YearsResult> {
  try {
    const response = await fetch("/api/years", {
      method: "POST",
      headers: {
        "x-plan-passcode": passcode,
        "content-type": "application/json",
      },
      body: JSON.stringify(body),
    });
    if (response.status === 401) return { status: "unauthorised" };
    if (!response.ok) {
      const data = (await response.json().catch(() => ({}))) as { error?: string };
      return { status: "error", message: data.error };
    }
    const data = (await response.json()) as { liveYear: number; years: number[] };
    return { status: "ok", liveYear: data.liveYear, years: data.years };
  } catch {
    return { status: "error" };
  }
}
