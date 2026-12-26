import type { ColorKey, CompanyColor, Status } from "./types";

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
  navy: { label: "Navy", base: "#1F3A5F", soft: "#E4EAF2", deep: "#14263F" },
  forest: { label: "Forest", base: "#33523A", soft: "#E5EBE4", deep: "#223828" },
  oxblood: { label: "Oxblood", base: "#6E2F32", soft: "#F0E3E3", deep: "#4B1F21" },
  umber: { label: "Umber", base: "#6B4A22", soft: "#F0E8DB", deep: "#4A3216" },
  graphite: { label: "Graphite", base: "#3B3F45", soft: "#E7E8E9", deep: "#25282C" },
};

export const COMPANY_COLOR_ORDER: CompanyColor[] = [
  "navy",
  "forest",
  "oxblood",
  "umber",
  "graphite",
];

export const STATUS: Record<Status, { label: string; color: string; soft: string }> = {
  planned: { label: "Planned", color: "#7C837C", soft: "#ECEDE9" },
  active: { label: "In progress", color: "#3E5C76", soft: "#E3EAF0" },
  done: { label: "Done", color: "#5B7355", soft: "#E6EBE0" },
  blocked: { label: "Blocked", color: "#B0422A", soft: "#F5E4DF" },
};

export const STATUS_ORDER: Status[] = ["planned", "active", "done", "blocked"];
