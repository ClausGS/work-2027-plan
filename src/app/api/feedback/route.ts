import { readIndex, readPlan, resolveRole } from "@/lib/server/planStore";
import {
  readFeedback,
  writeFeedback,
  type FeedbackItem,
  type FeedbackKind,
} from "@/lib/server/feedbackStore";

function json(data: unknown, status = 200) {
  return Response.json(data, { status, headers: { "cache-control": "no-store" } });
}

const MODEL =
  process.env.FEEDBACK_MODEL ?? process.env.AGENT_MODEL ?? "openai/gpt-4.1-mini";

async function draftReply(
  item: FeedbackItem,
  existing: FeedbackItem[],
): Promise<string | undefined> {
  if (!process.env.OPENROUTER_API_KEY) return undefined;

  const recent = existing
    .slice(0, 40)
    .map((entry) => `- [${entry.kind}] ${entry.title}`)
    .join("\n");

  try {
    const response = await fetch("https://openrouter.ai/api/v1/chat/completions", {
      method: "POST",
      headers: {
        authorization: `Bearer ${process.env.OPENROUTER_API_KEY}`,
        "content-type": "application/json",
        "x-title": "OKR 2027 feedback",
      },
      body: JSON.stringify({
        model: MODEL,
        temperature: 0.4,
        max_tokens: 220,
        messages: [
          {
            role: "system",
            content: [
              "You are the product assistant for an internal OKR app used by about ten departments.",
              "A user just submitted feedback. Reply in at most four short sentences.",
              "Say what you understood, in their terms.",
              "If it resembles an existing item, name it. If not, say it is new.",
              "For a problem, name the likely area but do not promise a fix or a date.",
              "Ask one clarifying question only if it would genuinely change the solution.",
              "Be warm, concrete and brief. Do not use headings or bullet lists.",
            ].join("\n"),
          },
          {
            role: "user",
            content: [
              `Type: ${item.kind}`,
              `Title: ${item.title}`,
              `Details: ${item.details}`,
              item.page ? `Page: ${item.page}` : "",
              item.department ? `Department: ${item.department}` : "",
              "",
              "Existing feedback:",
              recent || "(none yet)",
            ]
              .filter(Boolean)
              .join("\n"),
          },
        ],
      }),
    });

    if (!response.ok) return undefined;
    const data = (await response.json()) as {
      choices: { message: { content: string | null } }[];
    };
    const text = data.choices[0]?.message?.content?.trim();
    return text ? text.slice(0, 900) : undefined;
  } catch {
    return undefined;
  }
}

export async function GET(request: Request) {
  let live = null;
  try {
    const index = await readIndex();
    live = await readPlan(index.liveYear);
  } catch {
    return json({ error: "storage unavailable" }, 503);
  }

  const role = resolveRole(request, live);
  if (!role) return json({ error: "unauthorised" }, 401);

  try {
    const items = await readFeedback();
    return json({
      items: items
        .slice()
        .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
        .slice(0, 100),
    });
  } catch {
    return json({ error: "storage unavailable" }, 503);
  }
}

export async function POST(request: Request) {
  let live = null;
  try {
    const index = await readIndex();
    live = await readPlan(index.liveYear);
  } catch {
    return json({ error: "storage unavailable" }, 503);
  }

  const role = resolveRole(request, live);
  if (!role) return json({ error: "unauthorised" }, 401);

  let body: {
    kind?: FeedbackKind;
    title?: string;
    details?: string;
    page?: string;
  };
  try {
    body = await request.json();
  } catch {
    return json({ error: "invalid json" }, 400);
  }

  const kind = body.kind === "idea" ? "idea" : "problem";
  const title = (body.title ?? "").trim().slice(0, 160);
  const details = (body.details ?? "").trim().slice(0, 4000);
  if (!title || !details) return json({ error: "missing fields" }, 400);

  const department =
    role.kind === "department"
      ? (live?.departments ?? []).find((item) => item.id === role.departmentId)?.name
      : undefined;

  let existing: FeedbackItem[];
  try {
    existing = await readFeedback();
  } catch {
    existing = [];
  }

  const item: FeedbackItem = {
    id: crypto.randomUUID(),
    kind,
    title,
    details,
    page: (body.page ?? "").slice(0, 200) || undefined,
    year: live?.year,
    department,
    role: role.kind,
    createdAt: new Date().toISOString(),
    status: "new",
  };

  item.aiReply = await draftReply(item, existing);

  try {
    await writeFeedback([item, ...existing].slice(0, 500));
    return json({ item });
  } catch (error) {
    console.error("feedback write failed", error);
    return json({ error: "storage unavailable" }, 503);
  }
}
