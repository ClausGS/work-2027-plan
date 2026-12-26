import type { PlanDoc } from "./types";

/**
 * Deterministic seed. It contains only the setup work that has to happen in
 * January, plus the fixed dates we already know about. Objectives are added
 * once the job description and OKRs are settled.
 */
export const SEED: PlanDoc = {
  version: 1,
  year: 2027,
  title: "Work 2027",
  updatedAt: "2026-12-18T00:00:00.000Z",
  companyObjectives: [
    {
      id: "company-switching",
      title: "Increase Customer Switching Costs",
      color: "navy",
    },
  ],
  objectives: [],
  bau: [
    {
      id: "bau-role",
      title: "Write role description and weekly hours",
      start: "2027-01-04",
      end: "2027-01-08",
      status: "planned",
      notes: "What are you accountable for, and what does a normal week actually contain? These two numbers set the capacity budget for the year.",
    },
    {
      id: "bau-objectives",
      title: "Draft three objectives for the year",
      start: "2027-01-04",
      end: "2027-01-09",
      status: "planned",
      notes: "One objective per quarter as the lead OKR, the other two stay sustaining. Three is the ceiling.",
    },
    {
      id: "bau-krs",
      title: "Set three key results per objective",
      start: "2027-01-11",
      end: "2027-01-15",
      status: "planned",
      notes: "Each key result needs a number and a date. If it cannot be measured, it is an activity, not a result.",
    },
    {
      id: "bau-fixed",
      title: "Place fixed dates: fairs, shutdowns, reviews",
      start: "2027-01-11",
      end: "2027-01-15",
      status: "planned",
      notes: "Anything immovable goes on the fixed lane first. The rest of the plan fits around it.",
    },
    {
      id: "bau-milestones",
      title: "Map quarterly milestones",
      start: "2027-01-18",
      end: "2027-01-22",
      status: "planned",
      notes: "Only milestones on the year view. Activities live at month and week zoom.",
    },
  ],
  milestones: [
    {
      id: "ms-q1",
      title: "Q1 review — reset priorities",
      date: "2027-03-31",
      done: false,
    },
    {
      id: "ms-q2",
      title: "Q2 review — check range plan",
      date: "2027-06-30",
      done: false,
    },
    {
      id: "ms-q3",
      title: "Q3 review — prepare next year",
      date: "2027-09-30",
      done: false,
    },
    {
      id: "ms-q4",
      title: "Q4 review — draft 2028",
      date: "2027-12-17",
      done: false,
    },
  ],
  fixed: [
    {
      id: "fixed-cny",
      title: "Chinese New Year — factory shutdown risk",
      start: "2027-02-06",
      end: "2027-02-06",
      kind: "factory",
    },
  ],
  settings: {
    hoursPerWeek: 37,
    weeksWorked: 46,
    overheadPct: 35,
    roleTitle: "",
    roleNotes: "",
  },
};
