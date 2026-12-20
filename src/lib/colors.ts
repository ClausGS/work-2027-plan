import type { ColorKey, Status } from "./types";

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

export const STATUS: Record<Status, { label: string; color: string; soft: string }> = {
  planned: { label: "Planned", color: "#7C837C", soft: "#ECEDE9" },
  active: { label: "In progress", color: "#3E5C76", soft: "#E3EAF0" },
  done: { label: "Done", color: "#5B7355", soft: "#E6EBE0" },
  blocked: { label: "Blocked", color: "#B0422A", soft: "#F5E4DF" },
};

export const STATUS_ORDER: Status[] = ["planned", "active", "done", "blocked"];
