import { isNativeHostAvailable } from "./desktopBridge";
import { isSafePlannerCommand } from "./plannerCommandSafety";

export { isSafePlannerCommand };

const STATUS_TIMEOUT_MS = 3_500;
const INTERPRET_TIMEOUT_MS = 9_000;

export class AssistantRateLimitError extends Error {
  public readonly retryAfterSec?: number;

  constructor(message: string, retryAfterSec?: number) {
    super(message);
    this.name = "AssistantRateLimitError";
    this.retryAfterSec = retryAfterSec;
  }
}

export interface AssistantInterpreterTaskContext {
  title: string;
  dueDate?: string;
  startTime?: string;
  durationMin?: number;
  priority?: string;
}

export interface AssistantInterpreterHistoryTurn {
  role: "user" | "assistant";
  text: string;
}

export interface AssistantInterpreterContext {
  language?: "en" | "ar";
  islamicMode?: boolean;
  selectedDate?: string;
  openTaskTitles?: string[];
  openTaskDetails?: AssistantInterpreterTaskContext[];
  habitNames?: string[];
  recentTaskTitle?: string;
  progressSummary?: string;
  history?: AssistantInterpreterHistoryTurn[];
}

export interface AssistantInterpretationResult {
  commands: string[];
  reply?: string;
  suggestedActions?: Array<{ label: string; command: string }>;
}

type AIStatusState = "unknown" | "available" | "disabled";

let aiStatus: AIStatusState = "unknown";
let statusRequest: Promise<boolean> | null = null;

function isPackagedDesktopApp(): boolean {
  const isProd = Boolean(
    (import.meta as { env?: { PROD?: boolean } }).env?.PROD,
  );
  return isProd && isNativeHostAvailable();
}

async function fetchWithTimeout(
  url: string,
  init: RequestInit,
  timeoutMs: number,
): Promise<Response> {
  const controller = new AbortController();
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    return await Promise.race([
      fetch(url, { ...init, signal: controller.signal }),
      new Promise<never>((_, reject) => {
        timer = setTimeout(() => {
          controller.abort();
          reject(new Error("AI request timed out."));
        }, timeoutMs);
      }),
    ]);
  } finally {
    if (timer) clearTimeout(timer);
  }
}

export function isAssistantAIConfigured(): boolean {
  return aiStatus === "available";
}

export function shouldAttemptAssistantAI(): boolean {
  if (typeof fetch !== "function" || isPackagedDesktopApp()) {
    aiStatus = "disabled";
    return false;
  }
  return aiStatus !== "disabled";
}

export async function fetchAssistantAIStatus(): Promise<boolean> {
  if (typeof fetch !== "function" || isPackagedDesktopApp()) {
    aiStatus = "disabled";
    return false;
  }
  if (!statusRequest) {
    statusRequest = (async () => {
      try {
        const res = await fetchWithTimeout(
          "/api/assistant/status",
          { method: "GET" },
          STATUS_TIMEOUT_MS,
        );
        const contentType = (
          res.headers.get("content-type") || ""
        ).toLowerCase();
        if (!contentType.includes("application/json")) {
          // Static HTML SPA host (e.g. standalone static bundle) has no backend API.
          aiStatus = "disabled";
          return false;
        }
        if (!res.ok) {
          return false;
        }
        const data = (await res.json()) as { configured?: unknown };
        aiStatus = data?.configured === true ? "available" : "disabled";
        return aiStatus === "available";
      } catch {
        // Transient timeout or restart: leave status unknown so requests can still try AI.
        return false;
      } finally {
        statusRequest = null;
      }
    })();
  }
  return statusRequest;
}


export async function interpretAssistantRequest(
  request: string,
  context?: AssistantInterpreterContext,
): Promise<AssistantInterpretationResult> {
  if (isPackagedDesktopApp()) {
    aiStatus = "disabled";
    throw new Error("Offline desktop assistant handles requests locally.");
  }

  const trimmed = request.trim().slice(0, 1000);
  if (!trimmed) {
    throw new Error("A non-empty request is required.");
  }

  const res = await fetchWithTimeout(
    "/api/assistant/interpret",
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ request: trimmed, context }),
    },
    INTERPRET_TIMEOUT_MS,
  );

  const contentType = (res.headers.get("content-type") || "").toLowerCase();
  if (!contentType.includes("application/json")) {
    aiStatus = "disabled";
    throw new Error("AI understanding is unavailable.");
  }

  let payload: {
    command?: unknown;
    commands?: unknown;
    reply?: unknown;
    suggestedActions?: unknown;
    error?: unknown;
    retryAfterSec?: unknown;
  } = {};
  try {
    payload = (await res.json()) as typeof payload;
  } catch {
    // non-JSON response handled below
  }

  if (!res.ok) {
    if (res.status === 503) {
      aiStatus = "disabled";
    }
    const message =
      typeof payload.error === "string" && payload.error.trim()
        ? payload.error
        : "AI understanding is unavailable.";
    if (res.status === 429) {
      const retryHeader = Number(res.headers.get("retry-after"));
      const retryAfterSec =
        typeof payload.retryAfterSec === "number"
          ? payload.retryAfterSec
          : Number.isFinite(retryHeader) && retryHeader > 0
            ? retryHeader
            : undefined;
      throw new AssistantRateLimitError(message, retryAfterSec);
    }
    throw new Error(message);
  }

  aiStatus = "available";

  const commands: string[] = [];
  if (Array.isArray(payload.commands)) {
    for (const entry of payload.commands) {
      if (typeof entry === "string" && isSafePlannerCommand(entry)) {
        commands.push(entry.trim());
      }
    }
  } else if (
    typeof payload.command === "string" &&
    payload.command.trim() &&
    isSafePlannerCommand(payload.command)
  ) {
    commands.push(payload.command.trim());
  }

  const reply =
    typeof payload.reply === "string" && payload.reply.trim()
      ? payload.reply.trim().slice(0, 1600)
      : undefined;

  const suggestedActions: Array<{ label: string; command: string }> = [];
  if (Array.isArray(payload.suggestedActions)) {
    for (const item of payload.suggestedActions) {
      if (!item || typeof item !== "object") continue;
      const act = item as { label?: unknown; command?: unknown };
      if (
        typeof act.label === "string" &&
        act.label.trim() &&
        typeof act.command === "string" &&
        isSafePlannerCommand(act.command)
      ) {
        suggestedActions.push({
          label: act.label.trim().slice(0, 42),
          command: act.command.trim(),
        });
      }
    }
  }

  if (!commands.length && !reply) {
    throw new Error("The assistant returned an empty response.");
  }

  return {
    commands: commands.slice(0, 5),
    reply,
    suggestedActions: suggestedActions.length ? suggestedActions : undefined,
  };
}
