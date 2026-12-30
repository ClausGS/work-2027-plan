import { resolveRole, readIndex, readPlan } from "@/lib/server/planStore";
import type { PlanDoc } from "@/lib/types";

const MODEL = process.env.AGENT_MODEL ?? "openai/gpt-4.1-mini";

type Args = Record<string, unknown>;

interface Proposal {
  id: string;
  kind: string;
  summary: string;
  detail?: string;
  args: Args;
}

function json(data: unknown, status = 200) {
  return Response.json(data, { status, headers: { "cache-control": "no-store" } });
}

const READ_TOOLS = new Set(["get_okrs", "search_okrs", "get_updates"]);

/** A proposal card is the confirmation; a fixed, scannable summary replaces prose. */
function proposalsReply(proposals: Proposal[]): string {
  const lines = proposals.map((proposal) => `- **${proposal.summary}**`).join("\n");
  return `I have prepared ${
    proposals.length === 1 ? "a change" : `${proposals.length} changes`
  } for you to review:\n\n${lines}`;
}

/** Safety net: if the model asks for confirmation in prose, still offer buttons. */
function fallbackOptions(reply: string): string[] {
  const clean = reply.trim();
  if (!clean) return [];
  const text = clean.toLowerCase();
  const asksForConfirmation =
    /(would you like|want me to|shall i|should i|do you want|can i|may i|proceed|go ahead|is that (ok|okay|fine)|sound good|okay to|please confirm|confirm (if|whether|that))/.test(
      text,
    );
  if (!asksForConfirmation) return [];
  return ["Yes", "No"];
}

function text(value: unknown): string {
  return typeof value === "string" ? value.trim() : "";
}

function num(value: unknown): number | null {
  const parsed = typeof value === "number" ? value : Number(value);
  return Number.isFinite(parsed) ? parsed : null;
}

function findObjective(doc: PlanDoc, id: string) {
  return doc.objectives.find((item) => item.id === id);
}

type Role =
  | { kind: "admin" }
  | { kind: "ceo"; departmentId: string }
  | { kind: "department"; departmentId: string };

function canWrite(role: Role, objective?: { departmentId?: string }) {
  if (!objective) return false;
  if (role.kind === "admin" || role.kind === "ceo") return true;
  return objective.departmentId === role.departmentId;
}

function compact(doc: PlanDoc, departmentId?: string) {
  return {
    year: doc.year,
    statement: doc.companyStatement ?? null,
    companyObjectives: (doc.companyObjectives ?? []).map((company) => ({
      id: company.id,
      title: company.title,
      keyResults: (company.keyResults ?? []).map((kr) => kr.title),
    })),
    departments: (doc.departments ?? []).map((item) => item.name),
    objectives: doc.objectives
      .filter((objective) => !departmentId || objective.departmentId === departmentId)
      .map((objective) => ({
        id: objective.id,
        title: objective.title,
        companyId: objective.companyId,
        departmentId: objective.departmentId,
        keyResults: objective.keyResults.map((kr) => ({
          id: kr.id,
          title: kr.title,
          health: kr.health,
          metric: kr.metric,
          due: kr.due,
          initiatives: kr.actions.map((action) => ({
            id: action.id,
            title: action.title,
            status: action.status,
          })),
        })),
      })),
  };
}

function search(doc: PlanDoc, query: string) {
  const needle = query.toLowerCase();
  const hits: { level: string; title: string; objectiveId?: string; krId?: string; actionId?: string }[] = [];
  for (const company of doc.companyObjectives ?? []) {
    if (company.title.toLowerCase().includes(needle)) {
      hits.push({ level: "company objective", title: company.title });
    }
  }
  for (const objective of doc.objectives) {
    if (objective.title.toLowerCase().includes(needle)) {
      hits.push({ level: "department objective", title: objective.title, objectiveId: objective.id });
    }
    for (const kr of objective.keyResults) {
      if (kr.title.toLowerCase().includes(needle)) {
        hits.push({ level: "key result", title: kr.title, objectiveId: objective.id, krId: kr.id });
      }
      for (const action of kr.actions) {
        if (action.title.toLowerCase().includes(needle)) {
          hits.push({
            level: "initiative",
            title: action.title,
            objectiveId: objective.id,
            krId: kr.id,
            actionId: action.id,
          });
        }
      }
    }
  }
  return hits.slice(0, 40);
}

function updates(
  doc: PlanDoc,
  quarter: "1" | "2" | "3" | "4",
  departmentId?: string,
) {
  return doc.objectives
    .filter((objective) => !departmentId || objective.departmentId === departmentId)
    .map((objective) => ({
      objective: objective.title,
      update: objective.updates?.[quarter] ?? null,
      keyResults: objective.keyResults
        .map((kr) => ({
          title: kr.title,
          update: kr.updates?.[quarter] ?? null,
          initiatives: kr.actions
            .filter((action) => action.updates?.[quarter])
            .map((action) => ({ title: action.title, update: action.updates?.[quarter] })),
        }))
        .filter((kr) => kr.update || kr.initiatives.length > 0),
    }))
    .filter((row) => row.update || row.keyResults.length > 0);
}

const tools = [
  {
    type: "function",
    function: {
      name: "ask_user",
      description:
        "Ask the user to confirm or choose before you proceed. 2 to 4 short options; use Yes and No for a binary question. The user can also type or speak their own answer.",
      parameters: {
        type: "object",
        properties: {
          options: {
            type: "array",
            items: { type: "string" },
            minItems: 2,
            maxItems: 4,
          },
        },
        required: ["options"],
        additionalProperties: false,
      },
    },
  },
  {
    type: "function",
    function: {
      name: "get_okrs",
      description:
        "Read the plan: company objectives, department objectives and their key results. Optionally filter to one department id.",
      parameters: {
        type: "object",
        properties: { departmentId: { type: "string" } },
        additionalProperties: false,
      },
    },
  },
  {
    type: "function",
    function: {
      name: "search_okrs",
      description: "Find company objectives, department objectives, key results or initiatives by text.",
      parameters: {
        type: "object",
        properties: { query: { type: "string" } },
        required: ["query"],
        additionalProperties: false,
      },
    },
  },
  {
    type: "function",
    function: {
      name: "get_updates",
      description: "Read quarterly comments. quarter is 1, 2, 3 or 4.",
      parameters: {
        type: "object",
        properties: {
          quarter: { type: "string", enum: ["1", "2", "3", "4"] },
          departmentId: { type: "string" },
        },
        required: ["quarter"],
        additionalProperties: false,
      },
    },
  },
  {
    type: "function",
    function: {
      name: "set_kr_metric",
      description:
        "Propose a change to a key result's start/current/target numbers or unit. Omitted fields keep their current value.",
      parameters: {
        type: "object",
        properties: {
          objectiveId: { type: "string" },
          krId: { type: "string" },
          start: { type: "number" },
          current: { type: "number" },
          target: { type: "number" },
          unit: { type: "string" },
        },
        required: ["objectiveId", "krId"],
        additionalProperties: false,
      },
    },
  },
  {
    type: "function",
    function: {
      name: "set_kr_health",
      description: "Propose the health of a key result: on-target, off-target or review.",
      parameters: {
        type: "object",
        properties: {
          objectiveId: { type: "string" },
          krId: { type: "string" },
          health: { type: "string", enum: ["on-target", "off-target", "review"] },
        },
        required: ["objectiveId", "krId", "health"],
        additionalProperties: false,
      },
    },
  },
  {
    type: "function",
    function: {
      name: "set_initiative_status",
      description:
        "Propose an initiative status: not-started, planning, in-progress, review or implemented.",
      parameters: {
        type: "object",
        properties: {
          objectiveId: { type: "string" },
          actionId: { type: "string" },
          status: {
            type: "string",
            enum: ["not-started", "planning", "in-progress", "review", "implemented"],
          },
        },
        required: ["objectiveId", "actionId", "status"],
        additionalProperties: false,
      },
    },
  },
  {
    type: "function",
    function: {
      name: "write_update",
      description:
        "Propose a quarterly comment on a department objective, key result or initiative. Give exactly one of krId or actionId, or neither for the objective.",
      parameters: {
        type: "object",
        properties: {
          objectiveId: { type: "string" },
          krId: { type: "string" },
          actionId: { type: "string" },
          quarter: { type: "string", enum: ["1", "2", "3", "4"] },
          text: { type: "string" },
        },
        required: ["objectiveId", "quarter", "text"],
        additionalProperties: false,
      },
    },
  },
  {
    type: "function",
    function: {
      name: "clear_updates",
      description:
        "Propose clearing quarterly update text. Omit krId and actionId and set deep true to clear the objective and every key result and initiative beneath it. Give krId (and actionId) to clear one item.",
      parameters: {
        type: "object",
        properties: {
          objectiveId: { type: "string" },
          quarter: { type: "string", enum: ["1", "2", "3", "4"] },
          krId: { type: "string" },
          actionId: { type: "string" },
          deep: { type: "boolean" },
        },
        required: ["objectiveId", "quarter"],
        additionalProperties: false,
      },
    },
  },
  {
    type: "function",
    function: {
      name: "create_key_result",
      description: "Propose a new key result under a department objective.",
      parameters: {
        type: "object",
        properties: {
          objectiveId: { type: "string" },
          title: { type: "string" },
          due: { type: "string" },
          start: { type: "number" },
          target: { type: "number" },
          unit: { type: "string" },
        },
        required: ["objectiveId", "title", "due"],
        additionalProperties: false,
      },
    },
  },
  {
    type: "function",
    function: {
      name: "create_initiative",
      description: "Propose a new initiative under a key result.",
      parameters: {
        type: "object",
        properties: {
          objectiveId: { type: "string" },
          krId: { type: "string" },
          title: { type: "string" },
          start: { type: "string" },
          end: { type: "string" },
        },
        required: ["objectiveId", "krId", "title", "start", "end"],
        additionalProperties: false,
      },
    },
  },
  {
    type: "function",
    function: {
      name: "submit_feedback",
      description:
        "Propose a feedback item: a problem with the app or an idea for a new feature. Use this whenever the user wants to report something.",
      parameters: {
        type: "object",
        properties: {
          kind: { type: "string", enum: ["problem", "idea"] },
          title: { type: "string" },
          details: { type: "string" },
        },
        required: ["kind", "title", "details"],
        additionalProperties: false,
      },
    },
  },
  {
    type: "function",
    function: {
      name: "create_department_objective",
      description:
        "Propose a new department objective under a company objective. Only for the caller's own department unless admin.",
      parameters: {
        type: "object",
        properties: {
          companyId: { type: "string" },
          title: { type: "string" },
          departmentId: { type: "string" },
          quarter: { type: "number" },
        },
        required: ["companyId", "title"],
        additionalProperties: false,
      },
    },
  },
];

function propose(
  name: string,
  args: Args,
  doc: PlanDoc,
  role: Role,
): Proposal | { error: string } {
  const objectiveId = text(args.objectiveId);
  const objective = objectiveId ? findObjective(doc, objectiveId) : undefined;

  const needObjective = () => {
    if (!objective) return { error: "objective not found" };
    if (!canWrite(role, objective)) return { error: "outside your department" };
    return null;
  };

  if (name === "set_kr_metric") {
    const denied = needObjective();
    if (denied) return denied;
    const kr = objective?.keyResults.find((item) => item.id === text(args.krId));
    if (!kr) return { error: "key result not found" };
    const metric = { ...(kr.metric ?? { start: 0, current: 0, target: 1 }) };
    for (const key of ["start", "current", "target"] as const) {
      const value = num(args[key]);
      if (value !== null) metric[key] = value;
    }
    if (typeof args.unit === "string") metric.unit = args.unit;
    return {
      id: crypto.randomUUID(),
      kind: name,
      args: { objectiveId, krId: kr.id, metric },
      summary: `"${kr.title}": ${metric.start} → ${metric.current} → ${metric.target}${
        metric.unit ? ` ${metric.unit}` : ""
      }`,
    };
  }

  if (name === "set_kr_health") {
    const denied = needObjective();
    if (denied) return denied;
    const kr = objective?.keyResults.find((item) => item.id === text(args.krId));
    if (!kr) return { error: "key result not found" };
    const health = text(args.health);
    if (!["on-target", "off-target", "review"].includes(health)) {
      return { error: "invalid health" };
    }
    return {
      id: crypto.randomUUID(),
      kind: name,
      args: { objectiveId, krId: kr.id, health },
      summary: `"${kr.title}" health → ${health}`,
    };
  }

  if (name === "set_initiative_status") {
    const denied = needObjective();
    if (denied) return denied;
    const status = text(args.status);
    const allowed = ["not-started", "planning", "in-progress", "review", "implemented"];
    if (!allowed.includes(status)) return { error: "invalid status" };
    const action = objective?.keyResults
      .flatMap((kr) => kr.actions)
      .find((item) => item.id === text(args.actionId));
    if (!action) return { error: "initiative not found" };
    return {
      id: crypto.randomUUID(),
      kind: name,
      args: { objectiveId, actionId: action.id, status },
      summary: `"${action.title}" status → ${status}`,
    };
  }

  if (name === "write_update") {
    const denied = needObjective();
    if (denied) return denied;
    const quarter = text(args.quarter);
    if (!["1", "2", "3", "4"].includes(quarter)) return { error: "invalid quarter" };
    const body = text(args.text);
    if (!body) return { error: "empty update" };
    const krId = text(args.krId) || null;
    const actionId = text(args.actionId) || null;
    const kr = krId ? objective?.keyResults.find((item) => item.id === krId) : null;
    if (krId && !kr) return { error: "key result not found" };
    const action = actionId
      ? kr?.actions.find((item) => item.id === actionId)
      : null;
    if (actionId && !action) return { error: "initiative not found" };
    const target = action?.title ?? kr?.title ?? objective?.title;
    return {
      id: crypto.randomUUID(),
      kind: name,
      args: { objectiveId, krId, actionId, quarter, text: body },
      summary: `Q${quarter} update on "${target}"`,
      detail: body,
    };
  }

  if (name === "clear_updates") {
    const denied = needObjective();
    if (denied) return denied;
    const quarter = text(args.quarter);
    if (!["1", "2", "3", "4"].includes(quarter)) return { error: "invalid quarter" };
    const krId = text(args.krId) || null;
    const actionId = text(args.actionId) || null;
    const kr = krId ? objective?.keyResults.find((item) => item.id === krId) : null;
    if (krId && !kr) return { error: "key result not found" };
    const action = actionId
      ? kr?.actions.find((item) => item.id === actionId)
      : null;
    if (actionId && !action) return { error: "initiative not found" };

    const hasText = (item: { updates?: Record<string, string> }) =>
      Boolean(item.updates?.[quarter]?.trim());
    const targets: { updates?: Record<string, string> }[] = [];
    if (action) {
      if (hasText(action)) targets.push(action);
    } else if (kr) {
      if (hasText(kr)) targets.push(kr);
    } else if (objective) {
      if (hasText(objective)) targets.push(objective);
      if (args.deep === true) {
        for (const item of objective.keyResults) {
          if (hasText(item)) targets.push(item);
          for (const child of item.actions) {
            if (hasText(child)) targets.push(child);
          }
        }
      }
    }
    if (targets.length === 0) return { error: `no Q${quarter} updates to clear` };

    const target = action?.title ?? kr?.title ?? objective?.title;
    return {
      id: crypto.randomUUID(),
      kind: name,
      args: { objectiveId, quarter, krId, actionId, deep: args.deep === true },
      summary:
        targets.length === 1
          ? `Clear Q${quarter} update on "${target}"`
          : `Clear ${targets.length} Q${quarter} updates under "${target}"`,
    };
  }

  if (name === "create_key_result") {
    const denied = needObjective();
    if (denied) return denied;
    const title = text(args.title);
    if (!title) return { error: "missing title" };
    return {
      id: crypto.randomUUID(),
      kind: name,
      args: {
        objectiveId,
        title,
        due: text(args.due) || `${doc.year}-12-31`,
        start: num(args.start),
        target: num(args.target),
        unit: text(args.unit),
      },
      summary: `New key result under "${objective?.title}": ${title}`,
    };
  }

  if (name === "create_initiative") {
    const denied = needObjective();
    if (denied) return denied;
    const kr = objective?.keyResults.find((item) => item.id === text(args.krId));
    if (!kr) return { error: "key result not found" };
    const title = text(args.title);
    if (!title) return { error: "missing title" };
    return {
      id: crypto.randomUUID(),
      kind: name,
      args: {
        objectiveId,
        krId: kr.id,
        title,
        start: text(args.start),
        end: text(args.end),
      },
      summary: `New initiative under "${kr.title}": ${title}`,
    };
  }

  if (name === "submit_feedback") {
    const kind = text(args.kind) === "idea" ? "idea" : "problem";
    const title = text(args.title);
    const details = text(args.details);
    if (!title || !details) return { error: "missing title or details" };
    return {
      id: crypto.randomUUID(),
      kind: name,
      args: { kind, title, details },
      summary: `${kind === "idea" ? "Idea" : "Problem"}: ${title}`,
    };
  }

  if (name === "create_department_objective") {
    const companyId = text(args.companyId);
    const company = (doc.companyObjectives ?? []).find((item) => item.id === companyId);
    if (!company) return { error: "company objective not found" };
    const departmentId =
      role.kind === "department" ? role.departmentId : text(args.departmentId);
    if (!departmentId) return { error: "departmentId required" };
    const title = text(args.title);
    if (!title) return { error: "missing title" };
    return {
      id: crypto.randomUUID(),
      kind: name,
      args: {
        companyId,
        departmentId,
        title,
        quarter: num(args.quarter) ?? 0,
      },
      summary: `New department objective under "${company.title}": ${title}`,
    };
  }

  return { error: "unknown tool" };
}

async function callModel(messages: unknown[], toolList: unknown[]) {
  const response = await fetch("https://openrouter.ai/api/v1/chat/completions", {
    method: "POST",
    headers: {
      authorization: `Bearer ${process.env.OPENROUTER_API_KEY}`,
      "content-type": "application/json",
      "x-title": "OKR 2027",
    },
    body: JSON.stringify({
      model: MODEL,
      messages,
      tools: toolList,
      tool_choice: "auto",
      temperature: 0.2,
    }),
  });
  if (!response.ok) {
    const textBody = await response.text();
    throw new Error(`model ${response.status}: ${textBody.slice(0, 300)}`);
  }
  return (await response.json()) as {
    choices: {
      message: {
        role: string;
        content: string | null;
        tool_calls?: {
          id: string;
          type: string;
          function: { name: string; arguments: string };
        }[];
      };
    }[];
  };
}

export async function POST(request: Request) {
  if (!process.env.OPENROUTER_API_KEY) {
    return json({ error: "not-configured" }, 503);
  }

  let body: {
    messages?: { role: string; content: string }[];
    quarter?: string;
    departmentId?: string | null;
    mode?: "chat" | "brief";
  };
  try {
    body = await request.json();
  } catch {
    return json({ error: "invalid json" }, 400);
  }

  let index;
  let doc: PlanDoc | null;
  try {
    index = await readIndex();
    doc = await readPlan(index.liveYear);
  } catch (error) {
    console.error("agent read failed", error);
    return json({ error: "storage unavailable" }, 503);
  }

  const role = resolveRole(request, doc);
  if (!role) return json({ error: "unauthorised" }, 401);
  if (!doc) return json({ error: "no plan" }, 409);

  const quarter = body.quarter ?? "1";
  const departmentId =
    role.kind === "department" ? role.departmentId : body.departmentId ?? null;

  const snapshot = JSON.stringify(compact(doc, departmentId ?? undefined)).slice(
    0,
    15000,
  );

  const system = [
    `You are the assistant inside a 2027 OKR planner. Today is ${new Date().toISOString().slice(0, 10)}.`,
    "PLAN SNAPSHOT (this is the current live plan; use it as ground truth):",
    snapshot,
    `The live plan year is ${doc.year}. You are talking to ${
      role.kind === "admin"
        ? "an administrator: they can edit every department but not the company objectives"
        : role.kind === "ceo"
          ? "the CEO: they own the company objectives and can edit every department"
          : "a department owner"
    }.`,
    departmentId
      ? `The current department context is ${departmentId}.`
      : "The current view is all departments.",
    `The quarter in view is Q${quarter}.`,
    "Rules:",
    "- Reading is unlimited. Use get_okrs, search_okrs and get_updates whenever you need facts.",
    "- The snapshot above lists every department objective, its key results and their initiatives. Never say an item is missing if it appears there.",
    "- Every change must be proposed with a write tool. The user confirms before anything is saved. Never say a change is done.",
    "- Never write 'I prepared', 'I have cleared', 'I can' or 'I will' unless you called the matching write tool in this turn. If the request is clear, propose it; if it is ambiguous, call ask_user.",
    "- To clear update text use clear_updates, never write_update. 'All updates under an objective' means deep: true.",
    "- You may only propose changes for the caller's own department (or any department for admins).",
    "- Be concise and concrete. Use the exact objective, key result and initiative names.",
    "- When you need a decision or confirmation, you MUST call ask_user with 2–4 short options instead of asking in prose. Use Yes and No for binary questions. If your message ends with a question mark, it must have come with ask_user.",
    "- When you attach a change proposal, do not ask the user to confirm in text; the Apply button is the confirmation. Say what you prepared and stop.",
    "- If the user wants to report a problem or suggest a feature, call submit_feedback with a short title and a clear description.",
    "- Format for scanning: a short lead line, a blank line, then the proposed title on its own line in **bold**, then any detail as '-' bullets. Keep paragraphs to two or three lines.",
    "- Never invent numbers. If a value is unknown, ask.",
    body.mode === "brief"
      ? "- The user asked for a briefing. Read the plan and the chosen quarter updates, then write a short executive summary: progress by company objective, what is off target or in review, cross-department links and who has not reported. No proposals unless the user asked for a change."
      : "",
  ]
    .filter(Boolean)
    .join("\n");

  const messages: unknown[] = [
    { role: "system", content: system },
    ...(body.messages ?? []).slice(-12).map((message) => ({
      role: message.role === "assistant" ? "assistant" : "user",
      content: message.content,
    })),
  ];

  const proposals: Proposal[] = [];

  try {
    for (let step = 0; step < 5; step += 1) {
      const result = await callModel(messages, tools);
      const message = result.choices[0]?.message;
      if (!message) break;

      messages.push(message);

      if (!message.tool_calls?.length) {
        const hasProposals = proposals.length > 0;
        const raw = message.content ?? "";
        const reply = hasProposals ? proposalsReply(proposals) : raw;
        return json({
          reply,
          proposals,
          options: hasProposals ? [] : fallbackOptions(reply),
        });
      }

      for (const call of message.tool_calls) {
        let args: Args = {};
        try {
          args = JSON.parse(call.function.arguments || "{}") as Args;
        } catch {
          args = {};
        }

        if (call.function.name === "ask_user") {
          const hasProposals = proposals.length > 0;
          const options = hasProposals
            ? []
            : Array.isArray(args.options)
              ? args.options
                  .filter((value): value is string => typeof value === "string")
                  .slice(0, 4)
              : [];
          const content = message.content ?? "";
          return json({
            reply: hasProposals
              ? proposalsReply(proposals)
              : content || "Here is what I suggest. Pick one, or tell me your own.",
            proposals,
            options,
          });
        }

        let output: unknown;
        if (READ_TOOLS.has(call.function.name)) {
          if (call.function.name === "get_okrs") {
            const filter = text(args.departmentId) || departmentId || undefined;
            output = compact(doc, filter);
          } else if (call.function.name === "search_okrs") {
            output = search(doc, text(args.query));
          } else {
            output = updates(
              doc,
              ((text(args.quarter) || quarter) as "1" | "2" | "3" | "4"),
              departmentId ?? undefined,
            );
          }
        } else {
          const proposal = propose(call.function.name, args, doc, role);
          if ("error" in proposal) {
            output = { error: proposal.error };
          } else {
            proposals.push(proposal);
            output = { proposed: true, summary: proposal.summary };
          }
        }

        messages.push({
          role: "tool",
          tool_call_id: call.id,
          content: JSON.stringify(output).slice(0, 12000),
        });
      }
    }

    return json({
      reply: "I have prepared the changes. Review them below.",
      proposals,
    });
  } catch (error) {
    console.error("agent failed", error);
    return json({ error: "model unavailable" }, 502);
  }
}
