import { get, put } from "@vercel/blob";

export type FeedbackKind = "problem" | "idea";
export type FeedbackStatus = "new" | "planned" | "done";

export interface FeedbackItem {
  id: string;
  kind: FeedbackKind;
  title: string;
  details: string;
  page?: string;
  year?: number;
  department?: string;
  role?: string;
  createdAt: string;
  status: FeedbackStatus;
  aiReply?: string;
}

const PATH = "feedback.json";

export async function readFeedback(): Promise<FeedbackItem[]> {
  try {
    const result = await get(PATH, { access: "private", useCache: false });
    if (!result || result.statusCode !== 200) return [];
    const text = await new Response(result.stream).text();
    const parsed = JSON.parse(text) as FeedbackItem[];
    return Array.isArray(parsed) ? parsed : [];
  } catch (error) {
    const message = error instanceof Error ? error.message : "";
    if (message.toLowerCase().includes("not found")) return [];
    throw error;
  }
}

export async function writeFeedback(items: FeedbackItem[]) {
  await put(PATH, JSON.stringify(items), {
    access: "private",
    contentType: "application/json",
    addRandomSuffix: false,
    allowOverwrite: true,
  });
}
