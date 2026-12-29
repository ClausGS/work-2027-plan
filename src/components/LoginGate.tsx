"use client";

import { useState } from "react";
import { ArrowRight, Loader2, Lock } from "lucide-react";
import { Button, inputClass } from "./ui";

export function LoginGate({
  onUnlock,
}: {
  onUnlock: (passcode: string) => Promise<string | null>;
}) {
  const [passcode, setPasscode] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    if (!passcode.trim() || busy) return;
    setBusy(true);
    setError(null);
    const message = await onUnlock(passcode.trim());
    setBusy(false);
    if (message) setError(message);
  }

  return (
    <main className="relative flex h-full items-center justify-center overflow-hidden bg-paper px-5">
      <div
        aria-hidden
        className="pointer-events-none absolute -right-10 bottom-[-6vw] select-none font-sans text-[26vw] font-extrabold leading-none tracking-[-0.07em] text-ink/[0.045]"
      >
        2027
      </div>

      <div className="relative w-full max-w-[420px]">
        <div className="mb-8 flex items-center gap-2.5">
          <div className="flex h-7 items-center justify-center rounded-[2px] bg-ink px-2 font-mono text-[9.5px] font-semibold tracking-[0.07em] text-sheet">
            SBN OKR
          </div>
          <span className="font-mono text-[11px] tracking-[0.02em] text-muted">
            2027 · private
          </span>
        </div>

        <h1 className="text-[30px] font-semibold leading-[1.05] tracking-[-0.035em]">
          Open the 2027 plan
        </h1>
        <p className="mt-3 max-w-[38ch] text-[13.5px] leading-relaxed text-muted">
          One plan, the same on every computer. Enter the passcode once per device.
        </p>

        <form onSubmit={submit} className="mt-8">
          <label
            htmlFor="passcode"
            className="mb-1.5 block text-[11px] font-medium tracking-[0.02em] text-muted"
          >
            Passcode
          </label>
          <div className="flex gap-2">
            <div className="relative flex-1">
              <Lock
                size={14}
                className="pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 text-muted"
              />
              <input
                id="passcode"
                type="password"
                autoFocus
                autoComplete="current-password"
                value={passcode}
                onChange={(event) => {
                  setPasscode(event.target.value);
                  setError(null);
                }}
                placeholder="Your passcode"
                className={`${inputClass} h-9 pl-8 placeholder:text-muted/45`}
              />
            </div>
            <Button type="submit" variant="primary" disabled={busy || !passcode.trim()}>
              {busy ? <Loader2 size={14} className="animate-spin" /> : null}
              {busy ? "Opening" : "Open"}
              {!busy ? <ArrowRight size={14} /> : null}
            </Button>
          </div>
          {error ? (
            <p role="alert" className="mt-2 text-[12px] text-accent">
              {error}
            </p>
          ) : null}
        </form>

        <div className="mt-10 border-t border-rule pt-4 font-mono text-[10.5px] leading-relaxed text-muted/80">
          Saved to a private Vercel Blob store. The passcode is kept in this browser only.
        </div>
      </div>
    </main>
  );
}
