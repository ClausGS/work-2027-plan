"use client";

import { create } from "zustand";
import { SEED } from "./seed";
import type { AuthRole } from "./departments";
import type { PlanDoc, Selection, View, ZoomPreset, ZoomRequest } from "./types";

export const DOC_KEY = "w27:doc";
export const PASS_KEY = "w27:passcode";

type SyncState = "local" | "saving" | "saved" | "error";
type AuthState = "checking" | "locked" | "open";

interface PlanStore {
  doc: PlanDoc;
  hydrated: boolean;
  auth: AuthState;
  passcode: string | null;
  role: AuthRole;
  activeDepartment: string | null;
  viewYear: number;
  liveYear: number;
  years: number[];
  serverUpdatedAt: string | null;
  sync: SyncState;
  dirty: boolean;
  view: View;
  selection: Selection | null;
  sidebarOpen: boolean;
  sidebarCollapsed: boolean;
  scrollTarget: string | null;
  zoomRequest: ZoomRequest | null;
  collapsed: string[];

  setDoc: (doc: PlanDoc, options?: { keepSelection?: boolean }) => void;
  update: (mutate: (draft: PlanDoc) => void) => void;
  setHydrated: (value: boolean) => void;
  setAuth: (auth: AuthState) => void;
  setPasscode: (value: string | null) => void;
  setRole: (role: AuthRole) => void;
  setActiveDepartment: (id: string | null) => void;
  setYears: (years: number[], liveYear: number) => void;
  setViewYear: (year: number) => void;
  setServerUpdatedAt: (value: string | null) => void;
  setSync: (value: SyncState) => void;
  setDirty: (value: boolean) => void;
  setView: (view: View) => void;
  select: (selection: Selection | null) => void;
  setSidebarOpen: (open: boolean) => void;
  setSidebarCollapsed: (collapsed: boolean) => void;
  jumpTo: (date: string, selection?: Selection) => void;
  clearScrollTarget: () => void;
  requestZoom: (preset: ZoomPreset) => void;
  clearZoomRequest: () => void;
  toggleCollapse: (key: string) => void;
  setCollapsed: (keys: string[]) => void;
}

const now = () => new Date().toISOString();

export const usePlan = create<PlanStore>((set) => ({
  doc: SEED,
  hydrated: false,
  auth: "checking",
  passcode: null,
  role: null,
  activeDepartment: null,
  viewYear: SEED.year,
  liveYear: SEED.year,
  years: [SEED.year],
  serverUpdatedAt: null,
  sync: "local",
  dirty: false,
  view: "okrs",
  selection: null,
  sidebarOpen: false,
  sidebarCollapsed: false,
  scrollTarget: null,
  zoomRequest: null,
  collapsed: [],

  setDoc: (doc, options) =>
    set((state) => ({
      doc,
      dirty: false,
      selection: options?.keepSelection ? state.selection : null,
    })),

  update: (mutate) =>
    set((state) => {
      const draft = structuredClone(state.doc);
      mutate(draft);
      draft.updatedAt = now();
      return { doc: draft, dirty: true };
    }),

  setHydrated: (hydrated) => set({ hydrated }),
  setAuth: (auth) => set({ auth }),
  setPasscode: (passcode) => set({ passcode }),
  setRole: (role) => set({ role }),
  setActiveDepartment: (activeDepartment) => set({ activeDepartment }),
  setYears: (years, liveYear) => set({ years, liveYear }),
  setViewYear: (viewYear) => set({ viewYear }),
  setServerUpdatedAt: (serverUpdatedAt) => set({ serverUpdatedAt }),
  setSync: (sync) => set({ sync }),
  setDirty: (dirty) => set({ dirty }),
  setView: (view) =>
    set({
      view,
      selection: null,
      sidebarOpen: false,
      sidebarCollapsed: view === "timeline",
    }),
  select: (selection) => set({ selection }),
  setSidebarOpen: (sidebarOpen) => set({ sidebarOpen }),
  setSidebarCollapsed: (sidebarCollapsed) => set({ sidebarCollapsed }),

  jumpTo: (date, selection) =>
    set((state) => ({
      scrollTarget: date,
      selection: selection ?? state.selection,
    })),

  clearScrollTarget: () => set({ scrollTarget: null }),

  requestZoom: (preset) =>
    set((state) => ({
      zoomRequest: { preset, nonce: (state.zoomRequest?.nonce ?? 0) + 1 },
    })),

  clearZoomRequest: () => set({ zoomRequest: null }),

  toggleCollapse: (key) =>
    set((state) => ({
      collapsed: state.collapsed.includes(key)
        ? state.collapsed.filter((item) => item !== key)
        : [...state.collapsed, key],
    })),

  setCollapsed: (keys) => set({ collapsed: keys }),
}));
