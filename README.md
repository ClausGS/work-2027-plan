# Work 2027

A single-user, zoomable annual work planner. Year, quarter, month and week views;
objectives → key results → actions; milestones and fixed dates; a capacity model.

Live: <https://work-2027-plan.vercel.app>

## Deployment — the rule

Every change ships through GitHub. Do not use `vercel --prod` for routine updates.

```bash
git add -A
git commit -m "Describe the change"
git push origin main
```

Vercel is connected to `ClausGS/work-2027-plan` and deploys `main` automatically.
After pushing, confirm the Git deployment reaches **READY** and the production alias
serves the new build. Environment variables (`PLAN_PASSCODE`, `BLOB_READ_WRITE_TOKEN`)
live in Vercel, never in the repo. `.env.local` stays gitignored.

## Stack

- Next.js 16 (App Router) + React 19 + TypeScript + Tailwind CSS 4
- Zustand for state, custom pointer-event timeline (wheel zoom, drag to move, edge resize)
- Vercel Blob (private `plan.json`) for the shared plan, with a passcode gate
- localStorage as an instant local cache; the server copy wins when it is newer

## How it works

- `src/lib/types.ts` — the plan document model
- `src/lib/seed.ts` — the January setup tasks, quarterly reviews and CNY fixed date
- `src/app/api/plan/route.ts` — `GET` / `PUT` the plan, guarded by `x-plan-passcode`
- `src/components/Timeline.tsx` — the zoomable timeline
- `src/components/OkrView.tsx` — objectives, key results and actions
- `src/components/CapacityView.tsx` — the hours budget and device tools

The Blob read uses `useCache: false`; without it, overwrites can serve a cached copy
for a while and the UI looks like it lost a save.

## Environment

```
PLAN_PASSCODE=...        # required; compared against x-plan-passcode
BLOB_READ_WRITE_TOKEN=... # injected by the connected Blob store on Vercel
```

Local development:

```bash
npm install
npm run dev
```

The passcode can be changed in the Vercel project's environment variables; redeploy
afterwards. `npm run build` and `npm run lint` are the checks.

## Data

One `PlanDoc` JSON object at `plan.json` in a private Blob store. The app autosaves
every edit; there is no save button. Open tabs poll every couple of seconds and adopt
newer server copies, so changes appear on all devices. Writes are last-write-wins.

## Changing the plan from the command line

`scripts/plan.mjs` is the agent interface. It reads `PLAN_PASSCODE` from the
environment or `.env.local`, backs up the current plan to `.plan-backups/`, applies
path-addressed operations, then writes the result.

```bash
npm run plan -- summary
npm run plan -- get backup.json
npm run plan -- apply ops.json
```

Operations are `set`, `merge`, `delete` and `append`. Paths use ids, not indexes:

```json
[
  { "op": "merge", "path": "settings", "value": { "overheadPct": 35 } },
  {
    "op": "append",
    "path": "objectives/OBJECTIVE_ID/keyResults/KR_ID/actions",
    "value": {
      "title": "New action",
      "start": "2027-04-01",
      "end": "2027-04-14",
      "status": "planned"
    }
  },
  { "op": "delete", "path": "milestones/MILESTONE_ID" }
]
```

Useful paths: `settings`, `objectives`, `objectives/<id>`,
`objectives/<id>/keyResults/<krId>`, `objectives/<id>/keyResults/<krId>/actions/<actionId>`,
`bau`, `bau/<actionId>`, `milestones`, `milestones/<id>`, `fixed`, `fixed/<id>`.
