import type { ColorKey, CompanyColor, KeyResultHealth, Status } from "./types";

export const OBJECTIVE_COLORS: Record<
  ColorKey,
  { label: string; base: string; soft: string; deep: string }
> = {
  slate: { label: "Slate", base: "#3E5C76", soft: "#E3EAF0", deep: "#22384A" },
  moss: { label: "Moss", base: "#5B7355", soft: "#E6EBE0", deep: "#34452F" },
  ochre: { label: "Ochre", base: "#A07329", soft: "#F1E7D2", deep: "#5C4215" },
  plum: { label: "Plum", base: "#7A4E63", soft: "#EDE2E8", deep: "#4C2F3D" },
  steel: { label: "Steel", base: "#53666E", soft: "#E2E8EA", deep: "#314147" },
};

export const COLOR_ORDER: ColorKey[] = ["slate", "moss", "ochre", "plum", "steel"];

/** Stronger, darker bands for the company-objective level. */
export const COMPANY_COLORS: Record<
  CompanyColor,
  { label: string; base: string; soft: string; deep: string }
> = {
  navy: { label: "Navy", base: "#13314F", soft: "#DEE6EF", deep: "#0A1D30" },
  forest: { label: "Forest", base: "#2B4D30", soft: "#DFE8DE", deep: "#182E1B" },
  oxblood: { label: "Oxblood", base: "#6B2529", soft: "#EFDDDD", deep: "#401316" },
  umber: { label: "Umber", base: "#694414", soft: "#EEE2D0", deep: "#3F2909" },
  graphite: { label: "Graphite", base: "#2E3237", soft: "#E4E5E6", deep: "#191C1F" },
  indigo: { label: "Indigo", base: "#33326B", soft: "#E3E2F0", deep: "#1D1D45" },
  teal: { label: "Teal", base: "#155050", soft: "#DAEAE8", deep: "#0A3131" },
  aubergine: { label: "Aubergine", base: "#582647", soft: "#EBDDE5", deep: "#35132A" },
};

export const COMPANY_COLOR_ORDER: CompanyColor[] = [
  "navy",
  "forest",
  "oxblood",
  "umber",
  "indigo",
  "teal",
  "aubergine",
  "graphite",
];

export const STATUS: Record<Status, { label: string; color: string; soft: string }> = {
  "not-started": { label: "Not started", color: "#B0422A", soft: "#F5E4DF" },
  planning: { label: "Planning", color: "#A07329", soft: "#F6ECCE" },
  "in-progress": { label: "In progress", color: "#96741F", soft: "#F4E8C4" },
  review: { label: "Review", color: "#84652A", soft: "#F1E3BE" },
  implemented: { label: "Implemented", color: "#5B7355", soft: "#E6EBE0" },
};

export const KR_HEALTH: Record<
  KeyResultHealth,
  { label: string; color: string; soft: string }
> = {
  "on-target": { label: "On target", color: "#4F6B4A", soft: "#DCE8D8" },
  "off-target": { label: "Off target", color: "#B0422A", soft: "#F5E4DF" },
  review: { label: "Review", color: "#A07329", soft: "#F4E7C6" },
};

export const KR_HEALTH_ORDER: KeyResultHealth[] = [
  "on-target",
  "off-target",
  "review",
];

export const STATUS_ORDER: Status[] = [
  "not-started",
  "planning",
  "in-progress",
  "review",
  "implemented",
];
