import { clamp, dayDiff } from "./date";
import { getCompanyGroups } from "./companies";
import type {
  Action,
  CompanyObjective,
  FixedDate,
  KeyResult,
  Milestone,
  Objective,
  PlanDoc,
} from "./types";

export type SectionKey = "milestones" | "objectives" | "bau" | "fixed";

export type Row =
  | { kind: "milestones"; key: string; milestones: Milestone[]; height: number }
  | {
      kind: "section";
      key: string;
      section: SectionKey;
      label: string;
      hint?: string;
      count?: number;
      collapsed: boolean;
      height: number;
    }
  | {
      kind: "company";
      key: string;
      company: CompanyObjective;
      count: number;
      height: number;
    }
  | {
      kind: "objective";
      key: string;
      objective: Objective;
      collapsed: boolean;
      height: number;
    }
  | {
      kind: "kr";
      key: string;
      objective: Objective;
      kr: KeyResult;
      collapsed: boolean;
      height: number;
    }
  | {
      kind: "action";
      key: string;
      action: Action;
      objective?: Objective;
      height: number;
    }
  | { kind: "empty"; key: string; label: string; height: number }
  | { kind: "fixed"; key: string; fixed: FixedDate; height: number };

export function krCounts(kr: KeyResult): { done: number; total: number } {
  return {
    done: kr.actions.filter((action) => action.status === "done").length,
    total: kr.actions.length,
  };
}

export function krProgress(kr: KeyResult): number {
  const { done, total } = krCounts(kr);
  if (total === 0) return 0;
  return clamp((done / total) * 100, 0, 100);
}

export function objectiveProgress(objective: Objective): number {
  const actions = objective.keyResults.flatMap((kr) => kr.actions);
  if (actions.length === 0) return 0;
  const done = actions.filter((action) => action.status === "done").length;
  return clamp((done / actions.length) * 100, 0, 100);
}

export function actionBounds(actions: Action[]): { start: string; end: string } | null {
  if (actions.length === 0) return null;
  const start = actions.reduce((min, a) => (a.start < min ? a.start : min), actions[0].start);
  const end = actions.reduce((max, a) => (a.end > max ? a.end : max), actions[0].end);
  return { start, end };
}

export function objectiveBounds(objective: Objective): { start: string; end: string } | null {
  return actionBounds(objective.keyResults.flatMap((kr) => kr.actions));
}

export function buildRows(doc: PlanDoc, collapsed: Set<string>): Row[] {
  const rows: Row[] = [];
  const bauCollapsed = collapsed.has("section:bau");
  const fixedCollapsed = collapsed.has("section:fixed");

  rows.push({
    kind: "milestones",
    key: "lane:milestones",
    milestones: [...doc.milestones].sort((a, b) => dayDiff(a.date, b.date)),
    height: 46,
  });

  const companyGroups = getCompanyGroups(doc);

  for (const { company, objectives } of companyGroups) {
    rows.push({
      kind: "company",
      key: `company:${company.id}`,
      company,
      count: objectives.length,
      height: 38,
    });

    if (objectives.length === 0) {
      rows.push({
        kind: "empty",
        key: `company:${company.id}:empty`,
        label: "No team objectives.",
        height: 30,
      });
      continue;
    }

    for (const objective of objectives) {
    const objectiveKey = `obj:${objective.id}`;
    const isCollapsed = collapsed.has(objectiveKey);
    rows.push({
      kind: "objective",
      key: objectiveKey,
      objective,
      collapsed: isCollapsed,
      height: 46,
    });

    if (isCollapsed) continue;

    if (objective.keyResults.length === 0) {
      rows.push({
        kind: "empty",
        key: `${objectiveKey}:empty`,
        label: "No key results yet.",
        height: 34,
      });
    }

    for (const kr of objective.keyResults) {
      const krKey = `kr:${kr.id}`;
      const krCollapsed = collapsed.has(krKey);
      rows.push({
        kind: "kr",
        key: krKey,
        objective,
        kr,
        collapsed: krCollapsed,
        height: 38,
      });

      if (krCollapsed) continue;

      if (kr.actions.length === 0) {
        rows.push({
          kind: "empty",
          key: `${krKey}:empty`,
          label: "No key initiatives scheduled.",
          height: 30,
        });
      }

      for (const action of kr.actions) {
        rows.push({
          kind: "action",
          key: `action:${action.id}`,
          action,
          objective,
          height: 34,
        });
      }
    }
    }
  }

  rows.push({
    kind: "section",
    key: "section:bau",
    section: "bau",
    label: "Business as usual",
    hint: "The recurring work that is not an objective",
    count: doc.bau.length,
    collapsed: bauCollapsed,
    height: 34,
  });

  if (!bauCollapsed) {
    if (doc.bau.length === 0) {
      rows.push({
        kind: "empty",
        key: "empty:bau",
        label: "No recurring work scheduled.",
        height: 30,
      });
    }
    for (const action of doc.bau) {
      rows.push({
        kind: "action",
        key: `action:${action.id}`,
        action,
        height: 34,
      });
    }
  }

  rows.push({
    kind: "section",
    key: "section:fixed",
    section: "fixed",
    label: "Fixed dates",
    hint: "Immovable: fairs, shutdowns, holidays",
    count: doc.fixed.length,
    collapsed: fixedCollapsed,
    height: 34,
  });

  if (!fixedCollapsed) {
    for (const fixed of doc.fixed) {
      rows.push({ kind: "fixed", key: `fixed:${fixed.id}`, fixed, height: 34 });
    }
    if (doc.fixed.length === 0) {
      rows.push({
        kind: "empty",
        key: "empty:fixed",
        label: "No fixed dates yet.",
        height: 30,
      });
    }
  }

  return rows;
}
