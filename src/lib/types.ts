export type Status =
  | "not-started"
  | "planning"
  | "in-progress"
  | "review"
  | "implemented";

export type ColorKey = "slate" | "moss" | "ochre" | "plum" | "steel";

export type CompanyColor =
  | "navy"
  | "forest"
  | "oxblood"
  | "umber"
  | "graphite"
  | "indigo"
  | "teal"
  | "aubergine";

export interface CompanyKeyResult {
  id: string;
  title: string;
  /** Optional CEO note explaining or qualifying the measure. */
  description?: string;
}

export interface CompanyObjective {
  id: string;
  title: string;
  color: CompanyColor;
  keyResults?: CompanyKeyResult[];
  /** Optional CEO description of the objective. */
  description?: string;
}

export interface Department {
  id: string;
  name: string;
  /** Name of the person who owns the department's objectives. */
  owner?: string;
  /** Passcode that unlocks this department in edit mode. */
  code?: string;
  /** The CEO department owns the company objectives. */
  ceo?: boolean;
  /** Company objectives this department has added to its own list. */
  companyIds?: string[];
}

export type QuarterUpdates = Partial<Record<"1" | "2" | "3" | "4", string>>;

export type FixedKind = "event" | "factory" | "holiday" | "review";

export interface ChecklistItem {
  id: string;
  text: string;
  done: boolean;
}

export interface Action {
  id: string;
  title: string;
  start: string;
  end: string;
  status: Status;
  notes?: string;
  checklist?: ChecklistItem[];
  updates?: QuarterUpdates;
}

export type KeyResultHealth = "on-target" | "off-target" | "review";

export interface KeyResultMetric {
  start: number;
  current: number;
  target: number;
  unit?: string;
}

export interface KeyResult {
  id: string;
  title: string;
  due: string;
  actions: Action[];
  updates?: QuarterUpdates;
  metric?: KeyResultMetric;
  health?: KeyResultHealth;
}

export interface Objective {
  id: string;
  title: string;
  color: ColorKey;
  quarter: 0 | 1 | 2 | 3 | 4;
  companyId?: string;
  departmentId?: string;
  keyResults: KeyResult[];
  updates?: QuarterUpdates;
}

export interface Milestone {
  id: string;
  title: string;
  date: string;
  objectiveId?: string;
  done: boolean;
  notes?: string;
}

export interface FixedDate {
  id: string;
  title: string;
  start: string;
  end: string;
  kind: FixedKind;
}

export interface Settings {
  hoursPerWeek: number;
  weeksWorked: number;
  overheadPct: number;
  roleTitle?: string;
  roleNotes?: string;
}

export interface PlanDoc {
  version: 1;
  year: number;
  title: string;
  updatedAt: string;
  companyObjectives?: CompanyObjective[];
  /** The CEO's overall statement for this OKR year. */
  companyStatement?: string;
  departments?: Department[];
  objectives: Objective[];
  bau: Action[];
  milestones: Milestone[];
  fixed: FixedDate[];
  settings: Settings;
}

export type Selection =
  | { type: "action"; id: string; objectiveId?: string }
  | { type: "milestone"; id: string }
  | { type: "fixed"; id: string };

export type View = "okrs" | "dashboard" | "departments" | "company";

export type ZoomPreset = "year" | "quarter" | "month" | "week" | "fit" | "in" | "out";

export interface ZoomRequest {
  preset: ZoomPreset;
  nonce: number;
}
