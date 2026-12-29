"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { Loader2, TriangleAlert } from "lucide-react";
import { usePlan, DOC_KEY, PASS_KEY } from "@/lib/store";
import { fetchRemote, pushRemote } from "@/lib/sync";
import { Header, type AddKind } from "./Header";
import { OkrView } from "./OkrView";
import { DepartmentsPage } from "./Departments";
import { CompanyObjectivesPage } from "./CompanyObjectives";
import { DashboardView } from "./DashboardView";
import { Assistant } from "./Assistant";
import { DetailDrawer } from "./DetailDrawer";
import { AddDialog } from "./AddDialog";
import { LoginGate } from "./LoginGate";
import { MobilePlanner } from "./MobilePlanner";
import { useMediaQuery } from "@/lib/useMediaQuery";

function Splash() {
  return (
    <div className="flex h-full items-center justify-center bg-paper">
      <div className="flex items-center gap-2 font-mono text-[11px] text-muted">
        <Loader2 size={13} className="animate-spin" />
        Opening the plan
      </div>
    </div>
  );
}

export function PlannerApp() {
  const hydrated = usePlan((state) => state.hydrated);
  const auth = usePlan((state) => state.auth);
  const view = usePlan((state) => state.view);
  const doc = usePlan((state) => state.doc);
  const passcode = usePlan((state) => state.passcode);
  const sync = usePlan((state) => state.sync);
  const dirty = usePlan((state) => state.dirty);
  const selection = usePlan((state) => state.selection);
  const setView = usePlan((state) => state.setView);

  const [addKind, setAddKind] = useState<AddKind | null>(null);
  const [retry, setRetry] = useState(0);
  const saveInFlight = useRef(false);
  const isMobile = useMediaQuery("(max-width: 1023px)");

  const unlock = useCallback(async (pass: string) => {
    const store = usePlan.getState();
    store.setAuth("checking");
    const result = await fetchRemote(pass);

    if (result.status === "unauthorised") {
      window.localStorage.removeItem(PASS_KEY);
      store.setPasscode(null);
      store.setAuth("locked");
      return "That passcode does not match. Try again.";
    }

    if (result.status === "error") {
      window.localStorage.setItem(PASS_KEY, pass);
      store.setPasscode(pass);
      store.setAuth("open");
      store.setSync("error");
      return null;
    }

    window.localStorage.setItem(PASS_KEY, pass);
    store.setPasscode(pass);
    store.setRole(result.role);
    if (result.role?.kind === "department") {
      store.setActiveDepartment(result.role.departmentId);
    }
    if (result.liveYear) store.setYears(result.years, result.liveYear);

    if (result.doc) {
      store.setViewYear(result.doc.year);
    }

    if (result.doc) {
      // The server is the source of truth when the app opens. A stale local
      // copy must never be written back just because it exists.
      store.setDoc(result.doc);
      store.setServerUpdatedAt(result.doc.updatedAt);
      window.localStorage.setItem(DOC_KEY, JSON.stringify(result.doc));

      // A department login always starts on its own department.
      if (result.role?.kind === "department") {
        store.setActiveDepartment(result.role.departmentId);
      }
      if (result.role?.kind === "ceo") {
        store.setActiveDepartment(null);
      }
    } else {
      store.setServerUpdatedAt(null);
      store.setDirty(true);
    }

    store.setAuth("open");
    store.setSync("saved");
    return null;
  }, []);

  useEffect(() => {
    const state = usePlan.getState();
    if (state.hydrated) return;

    try {
      const raw = window.localStorage.getItem(DOC_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed && parsed.version === 1 && Array.isArray(parsed.objectives)) {
          state.setDoc(parsed);
        }
      }
    } catch {
      // A corrupt local copy is ignored; the server copy wins on unlock.
    }

    state.setHydrated(true);
    const stored = window.localStorage.getItem(PASS_KEY);
    if (stored) void unlock(stored);
    else state.setAuth("locked");
  }, [unlock]);

  useEffect(() => {
    if (!hydrated) return;
    window.localStorage.setItem(DOC_KEY, JSON.stringify(doc));
  }, [doc, hydrated]);

  // Progressive autosave: every edit is written shortly after it happens.
  // There is no save button, and a tab with no local edits never writes.
  useEffect(() => {
    if (!hydrated || auth !== "open" || !passcode || !dirty) return;

    const timer = window.setTimeout(async () => {
      if (saveInFlight.current) return;
      const state = usePlan.getState();
      if (!state.dirty) return;
      saveInFlight.current = true;
      let saved = false;
      const sent = state.doc.updatedAt;
      state.setSync("saving");
      try {
        const result = await pushRemote(passcode, state.doc);

        if (result.status === "ok") {
          saved = true;
          state.setServerUpdatedAt(result.updatedAt);
          if (usePlan.getState().doc.updatedAt === sent) {
            state.setDirty(false);
            state.setSync("saved");
          }
        } else if (result.status === "unauthorised") {
          window.localStorage.removeItem(PASS_KEY);
          state.setPasscode(null);
          state.setAuth("locked");
        } else {
          state.setSync("error");
        }
      } finally {
        saveInFlight.current = false;
        // Edits made while the request was in flight are still unsaved.
        // Re-run the effect so they are written after this response, never
        // concurrently with it (concurrent writes can land out of order).
        if (saved && usePlan.getState().dirty) {
          setRetry((value) => value + 1);
        }
      }
    }, 500);

    return () => window.clearTimeout(timer);
  }, [dirty, doc.updatedAt, hydrated, auth, passcode, retry]);

  useEffect(() => {
    if (sync !== "error" || !dirty) return;
    const retryTimer = window.setInterval(() => setRetry((value) => value + 1), 6000);
    return () => window.clearInterval(retryTimer);
  }, [sync, dirty]);

  // Near-realtime pull. Other devices see changes within a couple of seconds.
  // Local edits win until they are saved, then everyone converges.
  useEffect(() => {
    if (!hydrated || auth !== "open" || !passcode) return;
    let stopped = false;

    const tick = async () => {
      if (document.visibilityState !== "visible") return;
      const state = usePlan.getState();
      if (state.dirty || state.sync === "saving") return;

      const stateBefore = usePlan.getState();
      const result = await fetchRemote(passcode, stateBefore.viewYear);
      if (stopped || result.status !== "ok" || !result.doc) return;

      const current = usePlan.getState();
      if (current.dirty) return;
      current.setRole(result.role);
      if (result.liveYear) current.setYears(result.years, result.liveYear);
      if (
        result.liveYear &&
        result.role?.kind !== "admin" &&
        current.viewYear !== result.liveYear &&
        !current.dirty
      ) {
        const fresh = await fetchRemote(passcode, result.liveYear);
        if (fresh.status === "ok" && fresh.doc) {
          current.setDoc(fresh.doc, { keepSelection: true });
          current.setViewYear(fresh.doc.year);
          current.setServerUpdatedAt(fresh.doc.updatedAt);
          current.setSync("saved");
          window.localStorage.setItem(DOC_KEY, JSON.stringify(fresh.doc));
        }
        return;
      }
      if (
        result.doc.updatedAt !== current.doc.updatedAt &&
        new Date(result.doc.updatedAt).getTime() > new Date(current.doc.updatedAt).getTime()
      ) {
        current.setDoc(result.doc, { keepSelection: true });
        current.setServerUpdatedAt(result.doc.updatedAt);
        current.setSync("saved");
        window.localStorage.setItem(DOC_KEY, JSON.stringify(result.doc));
      }
    };

    const timer = window.setInterval(() => void tick(), 2200);
    const onVisibility = () => {
      if (document.visibilityState === "visible") void tick();
    };
    document.addEventListener("visibilitychange", onVisibility);
    void tick();

    return () => {
      stopped = true;
      window.clearInterval(timer);
      document.removeEventListener("visibilitychange", onVisibility);
    };
  }, [hydrated, auth, passcode]);

  if (!hydrated || auth === "checking") return <Splash />;
  if (auth === "locked") return <LoginGate onUnlock={unlock} />;

  if (isMobile) {
    return (
      <>
        <MobilePlanner onAdd={setAddKind} />
        <DetailDrawer
          key={selection ? `detail-${selection.type}:${selection.id}` : "detail-closed"}
        />
        <AddDialog
          key={addKind ? `add-${addKind}` : "add-closed"}
          kind={addKind}
          onClose={() => setAddKind(null)}
        />
        <Assistant />
      </>
    );
  }

  return (
    <div className="flex h-full flex-col bg-paper">
      <Header />

      {sync === "error" ? (
        <div className="flex items-center gap-2 border-b border-rule bg-paper px-4 py-1.5 text-[11px] text-muted">
          <TriangleAlert size={12} className="text-accent" />
          The server is out of reach. Changes stay on this device and sync when it returns.
          <button
            type="button"
            onClick={() => setRetry((value) => value + 1)}
            className="ml-auto font-medium text-ink underline decoration-rule underline-offset-4 hover:decoration-ink"
          >
            Retry
          </button>
        </div>
      ) : null}

      <div className="flex min-h-0 flex-1">
        <main className="min-w-0 flex-1">
          {view === "okrs" ? <OkrView /> : null}
          {view === "dashboard" ? <DashboardView /> : null}
          {view === "departments" ? (
            <DepartmentsPage onClose={() => setView("okrs")} />
          ) : null}
          {view === "company" ? (
            <CompanyObjectivesPage onClose={() => setView("okrs")} />
          ) : null}
        </main>

        <Assistant variant="sidebar" />
      </div>

      <DetailDrawer
        key={selection ? `detail-${selection.type}:${selection.id}` : "detail-closed"}
      />
      <AddDialog
        key={addKind ? `add-${addKind}` : "add-closed"}
        kind={addKind}
        onClose={() => setAddKind(null)}
      />
    </div>
  );
}
