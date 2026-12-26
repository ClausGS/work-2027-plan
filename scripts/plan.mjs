#!/usr/bin/env node
/**
 * Command-line access to the 2027 plan.
 *
 *   npm run plan -- summary
 *   npm run plan -- get backup.json
 *   npm run plan -- apply ops.json
 *   echo '[{"op":"merge","path":"settings","value":{"overheadPct":35}}]' | npm run plan -- apply -
 *
 * Paths address entities by id, so nothing depends on array order:
 *   settings
 *   objectives
 *   objectives/<objectiveId>
 *   objectives/<objectiveId>/keyResults/<krId>
 *   objectives/<objectiveId>/keyResults/<krId>/actions/<actionId>
 *   bau
 *   bau/<actionId>
 *   milestones
 *   milestones/<milestoneId>
 *   fixed
 *   fixed/<fixedId>
 *
 * Operations: set, merge, delete, append.
 * `append` creates an id when the value has none.
 */

import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { randomUUID } from "node:crypto";
import { resolve } from "node:path";

const BASE = process.env.PLAN_URL ?? "https://work-2027-plan.vercel.app";
const YEAR = process.env.PLAN_YEAR ? `?year=${process.env.PLAN_YEAR}` : "";
const passcode = process.env.PLAN_PASSCODE ?? readEnv("PLAN_PASSCODE");

function readEnv(key) {
  try {
    const text = readFileSync(resolve(process.cwd(), ".env.local"), "utf8");
    for (const line of text.split(/\r?\n/)) {
      const match = line.match(/^([A-Za-z0-9_]+)=(.*)$/);
      if (match && match[1] === key) {
        return match[2].replace(/^["']|["']$/g, "").trim();
      }
    }
  } catch {
    // no .env.local, fall through
  }
  return null;
}

if (!passcode) {
  console.error("PLAN_PASSCODE is not set and was not found in .env.local.");
  process.exit(1);
}

async function loadPlan() {
  const response = await fetch(`${BASE}/api/plan${YEAR}`, {
    headers: { "x-plan-passcode": passcode },
    cache: "no-store",
  });
  if (!response.ok) throw new Error(`GET /api/plan failed: ${response.status}`);
  const body = await response.json();
  if (!body.doc) throw new Error("No plan exists in the store yet.");
  return body.doc;
}

async function savePlan(doc) {
  doc.updatedAt = new Date().toISOString();
  const response = await fetch(`${BASE}/api/plan?year=${doc.year}`, {
    method: "PUT",
    headers: {
      "x-plan-passcode": passcode,
      "content-type": "application/json",
    },
    body: JSON.stringify({ doc }),
  });
  if (!response.ok) throw new Error(`PUT /api/plan failed: ${response.status}`);
}

function step(node, key) {
  if (Array.isArray(node)) {
    const found = node.find((item) => item && item.id === key);
    if (!found) throw new Error(`No entity with id "${key}"`);
    return found;
  }
  if (!node || typeof node !== "object" || !(key in node)) {
    throw new Error(`No path segment "${key}"`);
  }
  return node[key];
}

function target(doc, path) {
  const parts = path.split("/").filter(Boolean);
  if (parts.length === 0) throw new Error("A path is required");
  let parent = doc;
  for (let index = 0; index < parts.length - 1; index += 1) {
    parent = step(parent, parts[index]);
  }
  return { parent, key: parts[parts.length - 1] };
}

function applyOp(doc, op) {
  const { parent, key } = target(doc, op.path);
  const value = op.value;

  if (op.op === "set") {
    if (Array.isArray(parent)) {
      const index = parent.findIndex((item) => item.id === key);
      if (index < 0) throw new Error(`No entity with id "${key}"`);
      parent[index] = value;
    } else {
      parent[key] = value;
    }
    return;
  }

  if (op.op === "merge") {
    const item = Array.isArray(parent)
      ? parent.find((entry) => entry.id === key)
      : parent[key];
    if (!item || typeof item !== "object") {
      throw new Error(`Cannot merge into "${op.path}"`);
    }
    Object.assign(item, value);
    return;
  }

  if (op.op === "delete") {
    if (Array.isArray(parent)) {
      const index = parent.findIndex((item) => item.id === key);
      if (index < 0) throw new Error(`No entity with id "${key}"`);
      parent.splice(index, 1);
    } else {
      delete parent[key];
    }
    return;
  }

  if (op.op === "append") {
    const array = Array.isArray(parent) ? parent[key] : parent[key];
    if (!Array.isArray(array)) throw new Error(`"${op.path}" is not an array`);
    array.push({ ...value, id: value.id ?? randomUUID() });
    return;
  }

  throw new Error(`Unknown op "${op.op}"`);
}

function progress(objective) {
  const actions = objective.keyResults.flatMap((kr) => kr.actions);
  if (actions.length === 0) return 0;
  const done = actions.filter((action) => action.status === "done").length;
  return Math.round((done / actions.length) * 100);
}

function summarize(doc) {
  const actions = doc.objectives.reduce(
    (sum, objective) =>
      sum + objective.keyResults.reduce((inner, kr) => inner + kr.actions.length, 0),
    0,
  );
  const krs = doc.objectives.reduce((sum, objective) => sum + objective.keyResults.length, 0);
  console.log(
    `${doc.objectives.length} objectives · ${krs} key results · ${actions} key initiatives · ${doc.milestones.length} milestones · ${doc.fixed.length} fixed dates`,
  );
  for (const objective of doc.objectives) {
    const count = objective.keyResults.reduce((sum, kr) => sum + kr.actions.length, 0);
    console.log(
      `- ${objective.title} (Q${objective.quarter || "–"}) ${progress(objective)}% — ${objective.keyResults.length} KRs, ${count} initiatives`,
    );
  }
}

function backup(doc) {
  const dir = resolve(process.cwd(), ".plan-backups");
  mkdirSync(dir, { recursive: true });
  const file = resolve(dir, `plan-${new Date().toISOString().replace(/[:.]/g, "-")}.json`);
  writeFileSync(file, JSON.stringify(doc, null, 2));
  return file;
}

async function readStdin() {
  let data = "";
  for await (const chunk of process.stdin) data += chunk;
  return data;
}

async function main() {
  const [command, argument] = process.argv.slice(2);

  if (!command || command === "--help" || command === "help") {
    console.log(
      [
        "Usage:",
        "  npm run plan -- summary",
        "  npm run plan -- get [file.json]",
        "  npm run plan -- apply <ops.json|->",
        "",
        "Ops: set, merge, delete, append. See the header of scripts/plan.mjs.",
      ].join("\n"),
    );
    return;
  }

  if (command === "summary") {
    summarize(await loadPlan());
    return;
  }

  if (command === "get") {
    const doc = await loadPlan();
    if (argument) {
      writeFileSync(resolve(process.cwd(), argument), JSON.stringify(doc, null, 2));
      console.log(`Wrote ${argument}`);
    } else {
      console.log(JSON.stringify(doc, null, 2));
    }
    return;
  }

  if (command === "apply") {
    if (!argument) throw new Error("Pass an ops file, or - to read stdin.");
    const raw = argument === "-" ? await readStdin() : readFileSync(resolve(process.cwd(), argument), "utf8");
    const ops = JSON.parse(raw);
    if (!Array.isArray(ops)) throw new Error("The ops file must contain a JSON array.");

    const doc = await loadPlan();
    const backupPath = backup(doc);
    const draft = structuredClone(doc);
    for (const op of ops) {
      applyOp(draft, op);
      console.log(`${op.op} ${op.path}`);
    }
    await savePlan(draft);
    console.log(`Backup: ${backupPath}`);
    summarize(draft);
    return;
  }

  throw new Error(`Unknown command "${command}"`);
}

main().catch((error) => {
  console.error(error instanceof Error ? error.message : error);
  process.exit(1);
});
