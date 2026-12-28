import { readIndex, readPlan, resolveRole } from "@/lib/server/planStore";

function json(data: unknown, status = 200) {
  return Response.json(data, { status, headers: { "cache-control": "no-store" } });
}

const MODEL = process.env.TRANSCRIBE_MODEL ?? "openai/whisper-large-v3";
const FORMATS = new Set(["wav", "mp3", "flac", "m4a", "ogg", "webm", "aac"]);

export async function POST(request: Request) {
  if (!process.env.OPENROUTER_API_KEY) {
    return json({ error: "not-configured" }, 503);
  }

  let body: { audio?: string; format?: string; language?: string };
  try {
    body = await request.json();
  } catch {
    return json({ error: "invalid json" }, 400);
  }

  let live = null;
  try {
    const index = await readIndex();
    live = await readPlan(index.liveYear);
  } catch {
    return json({ error: "storage unavailable" }, 503);
  }

  const role = resolveRole(request, live);
  if (!role) return json({ error: "unauthorised" }, 401);

  const audio = typeof body.audio === "string" ? body.audio : "";
  const format = String(body.format ?? "webm");
  if (!audio) return json({ error: "missing audio" }, 400);
  if (!FORMATS.has(format)) return json({ error: "unsupported format" }, 400);

  // ~10 MB of base64 is roughly a minute of speech; the upstream times out at 60s.
  if (audio.length > 14_000_000) return json({ error: "audio too long" }, 413);

  try {
    const response = await fetch("https://openrouter.ai/api/v1/audio/transcriptions", {
      method: "POST",
      headers: {
        authorization: `Bearer ${process.env.OPENROUTER_API_KEY}`,
        "content-type": "application/json",
        "x-title": "OKR 2027",
      },
      body: JSON.stringify({
        model: MODEL,
        input_audio: { data: audio, format },
        language: body.language ?? "en",
      }),
    });

    if (!response.ok) {
      const text = await response.text();
      console.error("transcribe failed", response.status, text.slice(0, 300));
      return json({ error: "transcription failed" }, 502);
    }

    const data = (await response.json()) as { text?: string };
    return json({ text: (data.text ?? "").trim() });
  } catch (error) {
    console.error("transcribe failed", error);
    return json({ error: "transcription failed" }, 502);
  }
}
