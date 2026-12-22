// A thin client for the Anthropic Messages API. The key lives only in the Edge Function's secrets.

export class LlmError extends Error {
  status: number; code: string;
  constructor(message: string, status = 502, code = "ai_error") { super(message); this.status = status; this.code = code; }
}

export interface LlmOptions {
  fetch?: typeof fetch;
  apiKey: string;
  sleep?: (ms: number) => Promise<void>;
}
export interface Call {
  model: string;
  system: string;
  user: string;
  maxTokens: number;
  timeoutMs?: number;
  signal?: AbortSignal;
}
export interface Reply { text: string; truncated: boolean; }

export function makeLlm(o: LlmOptions) {
  const f = o.fetch || fetch;
  const sleep = o.sleep || ((ms: number) => new Promise((r) => setTimeout(r, ms)));
  const noThinking = new Set<string>();   // models that refused the "thinking: disabled" field

  async function once(c: Call, withThinking: boolean): Promise<Response> {
    const body: Record<string, unknown> = {
      model: c.model,
      max_tokens: c.maxTokens,
      system: c.system,
      messages: [{ role: "user", content: c.user }]
    };
    if (withThinking) body.thinking = { type: "disabled" };   // the answer is written from the records; no hidden reasoning needed
    const timeout = AbortSignal.timeout(c.timeoutMs ?? 100000);
    return await f("https://api.anthropic.com/v1/messages", {
      method: "POST",
      headers: { "content-type": "application/json", "x-api-key": o.apiKey, "anthropic-version": "2023-06-01" },
      body: JSON.stringify(body),
      signal: c.signal ? AbortSignal.any([c.signal, timeout]) : timeout
    });
  }

  return async function complete(c: Call): Promise<Reply> {
    let res: Response | null = null;
    let detail = "";
    for (let attempt = 0; attempt < 3; attempt++) {
      try {
        res = await once(c, !noThinking.has(c.model));
      } catch (e) {
        if ((e as Error).name === "AbortError" || (e as Error).name === "TimeoutError") throw new LlmError("The AI took too long to answer. Please try again.", 504, "ai_timeout");
        throw new LlmError("The AI service could not be reached. Please try again.", 502, "ai_unreachable");
      }
      if (res.status === 400 && !noThinking.has(c.model)) {
        const t = await res.clone().text();
        if (/thinking/i.test(t)) { noThinking.add(c.model); continue; }   // retry once without the field
      }
      if (res.status === 429 || res.status === 529 || res.status >= 500) {
        detail = String(res.status);
        await sleep(1500 * (attempt + 1));
        continue;
      }
      break;
    }
    if (!res) throw new LlmError("The AI service is not available.", 503, "ai_unavailable");
    if (res.status === 429 || res.status === 529 || res.status >= 500) throw new LlmError("The AI service is busy right now. Please try again in a minute.", 503, "ai_busy");
    const raw = await res.text();
    let j: { content?: { type: string; text?: string }[]; stop_reason?: string; error?: { message?: string; type?: string } } = {};
    try { j = JSON.parse(raw); } catch { /* handled below */ }
    if (res.status === 401 || res.status === 403) throw new LlmError("The assistant's AI key was refused. The administrator needs to check it in Supabase > Edge Functions > Secrets.", 503, "ai_key");
    if (res.status === 404 || (res.status === 400 && /model/i.test(j.error?.message || ""))) throw new LlmError("The AI model name is not available. The administrator can change it in the secrets AI_MODEL_WRITE and AI_MODEL_FAST.", 503, "ai_model");
    if (res.status === 400 && /credit|billing|balance/i.test(j.error?.message || "")) throw new LlmError("The AI account has no credit left. The administrator needs to add credit at console.anthropic.com.", 503, "ai_billing");
    if (!res.ok) throw new LlmError(`The AI service refused the request (${res.status}${detail ? ", " + detail : ""}).`, 502, "ai_error");
    const textOut = (j.content || []).filter((b) => b.type === "text").map((b) => b.text || "").join("").trim();
    if (!textOut) throw new LlmError("The AI returned no text. Please try again.", 502, "ai_empty");
    return { text: textOut, truncated: j.stop_reason === "max_tokens" };
  };
}

/** The first JSON object in a reply, even when the model wraps it in a code fence or adds a sentence. */
export function extractJson<T = unknown>(s: string): T | null {
  const clean = s.replace(/```(?:json)?/gi, "");
  const start = clean.indexOf("{");
  if (start < 0) return null;
  let depth = 0, inStr = false, esc = false;
  for (let i = start; i < clean.length; i++) {
    const ch = clean[i];
    if (inStr) { if (esc) esc = false; else if (ch === "\\") esc = true; else if (ch === '"') inStr = false; continue; }
    if (ch === '"') inStr = true;
    else if (ch === "{") depth++;
    else if (ch === "}" && --depth === 0) {
      try { return JSON.parse(clean.slice(start, i + 1)) as T; } catch { return null; }
    }
  }
  return null;
}
