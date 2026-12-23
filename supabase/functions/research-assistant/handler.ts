// The research assistant: PubMed search + AI writing + citation checking.
// Every reference the user sees is built from PubMed's own record, never typed by the AI.
import { PubMed, PubMedError, publicRef, type PublicRef, type Rec } from "./pubmed.ts";
import { extractJson, LlmError, makeLlm, type Provider } from "./llm.ts";
import { citedIn, convertMarkers, stripMarkers, trimToSentence } from "./cites.ts";
import * as P from "./prompts.ts";

export interface Deps {
  env: (name: string) => string | undefined;
  fetch: typeof fetch;
  sleep?: (ms: number) => Promise<void>;
  now?: () => number;
}

/** Which AI service the secrets select, its key and the model names to try (the first one that exists is used). */
export function aiSetup(env: (name: string) => string | undefined): { provider: Provider; key: string; write: string[]; fast: string[] } {
  const gemini = env("GEMINI_API_KEY") || "", claude = env("ANTHROPIC_API_KEY") || "";
  const want = (env("AI_PROVIDER") || "").toLowerCase();
  const provider: Provider = want === "gemini" || want === "anthropic" ? want : gemini ? "gemini" : "anthropic";
  const key = provider === "gemini" ? gemini : claude;
  const one = (name: string, fallback: string[]) => (env(name) ? [env(name) as string] : fallback);
  return provider === "gemini"
    ? { provider, key, write: one("AI_MODEL_WRITE", ["gemini-3.5-flash", "gemini-2.5-flash", "gemini-3.1-flash-lite"]), fast: one("AI_MODEL_FAST", ["gemini-3.1-flash-lite", "gemini-2.5-flash-lite", "gemini-2.5-flash"]) }
    : { provider, key, write: one("AI_MODEL_WRITE", ["claude-sonnet-5-5"]), fast: one("AI_MODEL_FAST", ["claude-haiku-5-5"]) };
}

const CORS = {
  "access-control-allow-origin": "*",
  "access-control-allow-headers": "authorization, apikey, content-type, x-client-info",
  "access-control-allow-methods": "GET, POST, OPTIONS",
  "access-control-max-age": "86400"
};
const json = (status: number, body: unknown) => new Response(JSON.stringify(body), { status, headers: { ...CORS, "content-type": "application/json; charset=utf-8", "cache-control": "no-store" } });
class HttpError extends Error {
  status: number; code: string;
  constructor(status: number, code: string, message: string) { super(message); this.status = status; this.code = code; }
}

/* ---------- input checks ---------- */
const str = (v: unknown, max: number) => (typeof v === "string" ? v.replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, "").trim().slice(0, max) : "");
const oneOf = <T extends string>(v: unknown, list: readonly T[], d: T): T => (list.includes(v as T) ? (v as T) : d);
const year = (v: unknown) => { const n = Number(v); return Number.isInteger(n) && n >= 1900 && n <= 2100 ? n : undefined; };

export function cleanQuery(q: unknown): string {
  let s = typeof q === "string" ? q.replace(/[\u0000-\u001f]/g, " ").replace(/\s+/g, " ").trim().slice(0, 500) : "";
  const open = (s.match(/\(/g) || []).length, close = (s.match(/\)/g) || []).length;
  if (open !== close) s = s.replace(/[()]/g, " ");
  if ((s.match(/"/g) || []).length % 2) s = s.replace(/"/g, "");
  s = s.replace(/\s+/g, " ").trim();
  return s.length >= 3 ? s : "";
}

/* ---------- the Supabase side: who is asking, and the daily budget ---------- */
function jwtSub(token: string): string {
  try {
    const part = token.split(".")[1].replace(/-/g, "+").replace(/_/g, "/");
    return String(JSON.parse(atob(part + "=".repeat((4 - (part.length % 4)) % 4))).sub || "");
  } catch { return ""; }
}

/* A harmless check that anyone may run (no sign-in, fixed search, answer cached for ten minutes): it shows
   whether PubMed can be reached from the server and whether its records are read correctly. */
let healthCache: { at: number; body: Record<string, unknown> } | null = null;
async function health(deps: Deps): Promise<Response> {
  const now = (deps.now || Date.now)();
  if (healthCache && now - healthCache.at < 600000) return json(200, healthCache.body);
  const body: Record<string, unknown> = { ok: true, service: "research-assistant" };
  try {
    const pm = new PubMed({ fetch: deps.fetch, sleep: deps.sleep, apiKey: deps.env("NCBI_API_KEY"), email: deps.env("NCBI_EMAIL") });
    const found = await pm.search("zebrafish oxidative stress", { retmax: 3 });
    const recs = [...(await pm.records(found.ids)).values()];
    const r = recs[0];
    body.pubmed = {
      reachable: true, found: found.count, read: recs.length,
      withAbstract: recs.filter((x) => x.abstract.length > 100).length, withAuthors: recs.filter((x) => x.authors.length > 0).length,
      sample: r ? { pmid: r.pmid, title: r.title.slice(0, 140), journal: r.journal, year: r.year, doi: r.doi, citation: publicRef(r).citation.slice(0, 220) } : null
    };
    body.ok = recs.some((x) => x.title && x.abstract.length > 100 && x.authors.length > 0);
  } catch (e) {
    body.ok = false; body.pubmed = { reachable: false, error: (e as Error).message };
  }
  healthCache = { at: now, body };
  return json(200, body);
}

export async function handle(req: Request, deps: Deps): Promise<Response> {
  if (req.method === "OPTIONS") return new Response(null, { status: 204, headers: CORS });
  if (req.method === "GET") return health(deps);
  if (req.method !== "POST") return json(405, { ok: false, code: "method", message: "Use POST." });
  const t0 = (deps.now || Date.now)();
  const elapsed = () => (deps.now || Date.now)() - t0;
  const env = deps.env;
  const base = (env("SUPABASE_URL") || "").replace(/\/$/, "");
  const auth = req.headers.get("authorization") || "";
  const token = auth.replace(/^Bearer\s+/i, "").trim();
  const apikey = req.headers.get("apikey") || env("SUPABASE_ANON_KEY") || "";
  if (!token || !base) return json(401, { ok: false, code: "signin", message: "Please sign in again." });

  let input: Record<string, unknown>;
  try {
    const raw = await req.text();
    if (raw.length > 120000) return json(413, { ok: false, code: "too_big", message: "The request is too large." });
    input = JSON.parse(raw);
    if (!input || typeof input !== "object") throw new Error("shape");
  } catch { return json(400, { ok: false, code: "bad_request", message: "The request could not be read." }); }
  const action = str(input.action, 30);

  const rpc = async (name: string, args: Record<string, unknown>) => {
    const res = await deps.fetch(`${base}/rest/v1/rpc/${name}`, {
      method: "POST", headers: { apikey, authorization: `Bearer ${token}`, "content-type": "application/json" }, body: JSON.stringify(args)
    });
    const text = await res.text();
    let data: unknown = null;
    try { data = text ? JSON.parse(text) : null; } catch { /* keep null */ }
    if (!res.ok) {
      const msg = String((data as { message?: string } | null)?.message || "");
      if (res.status === 401 || /jwt|token/i.test(msg)) throw new HttpError(401, "signin", "Please sign in again.");
      if (/teaching staff/i.test(msg)) throw new HttpError(403, "staff_only", "The research assistant is for teaching staff.");
      if (/used all of today/i.test(msg)) throw new HttpError(429, "limit", msg);
      throw new HttpError(502, "database", "The server could not check your account. Please try again.");
    }
    return data;
  };

  try {
    const setup = aiSetup(env);
    const configured = Boolean(setup.key);
    if (action === "status") {
      const row = ((await rpc("ai_status", {})) as { daily: number; used: number; remaining: number }[])[0];
      return json(200, { ok: true, configured, provider: configured ? setup.provider : null, ...row });
    }

    /* what each action costs, checked before anything is spent */
    const cost = action === "ask" ? (input.length === "detailed" ? 2 : 1)
      : action === "review_plan" ? 3 : action === "review_section" ? 2 : action === "review_abstract" ? 1 : 0;
    if (!cost) throw new HttpError(400, "bad_action", "Unknown request.");
    if (!configured) throw new HttpError(503, "not_configured", "The AI part of the assistant is not switched on yet. The administrator needs to add the secret GEMINI_API_KEY (or ANTHROPIC_API_KEY) in Supabase > Edge Functions > Secrets.");

    const ctx = makeContext(deps, elapsed, req.signal);
    const left = (await rpc("ai_take", { p_credits: cost })) as number;
    const refund = async () => {
      const key = env("SUPABASE_SERVICE_ROLE_KEY");
      const sub = jwtSub(token);
      if (!key || !sub) return;
      try { await deps.fetch(`${base}/rest/v1/rpc/ai_refund`, { method: "POST", headers: { apikey: key, authorization: `Bearer ${key}`, "content-type": "application/json" }, body: JSON.stringify({ p_user: sub, p_credits: cost }) }); } catch { /* best effort */ }
    };
    try {
      const result = action === "ask" ? await ask(input, ctx)
        : action === "review_plan" ? await reviewPlan(input, ctx)
        : action === "review_section" ? await reviewSection(input, ctx)
        : await reviewAbstract(input, ctx);
      return json(200, { ok: true, ...result, remaining: left });
    } catch (e) {
      await refund();
      throw e;
    }
  } catch (e) {
    if (e instanceof HttpError) return json(e.status, { ok: false, code: e.code, message: e.message });
    if (e instanceof LlmError) return json(e.status, { ok: false, code: e.code, message: e.message });
    if (e instanceof PubMedError) return json(502, { ok: false, code: "pubmed", message: e.message + " Please try again in a moment." });
    console.error("assistant error", (e as Error).message);
    return json(500, { ok: false, code: "error", message: "Something went wrong. Please try again." });
  }
}

/* ---------- shared machinery ---------- */
interface Ctx {
  pm: PubMed;
  ask: (kind: "write" | "fast", system: string, user: string, maxTokens: number, timeoutMs?: number) => Promise<{ text: string; truncated: boolean }>;
  elapsed: () => number;
}
function makeContext(deps: Deps, elapsed: () => number, signal: AbortSignal): Ctx {
  const env = deps.env;
  const setup = aiSetup(env);
  const complete = makeLlm({ fetch: deps.fetch, provider: setup.provider, apiKey: setup.key, sleep: deps.sleep });
  const models = { write: setup.write, fast: setup.fast };
  const dead = new Set<string>();   // model names the service said it does not have
  const pm = new PubMed({ fetch: deps.fetch, apiKey: env("NCBI_API_KEY"), email: env("NCBI_EMAIL"), sleep: deps.sleep, signal });
  return {
    pm, elapsed,
    ask: async (kind, system, user, maxTokens, timeoutMs) => {
      /* try the model names in turn; one that the service does not know is skipped */
      let last: unknown = null;
      for (const model of models[kind]) {
        if (dead.has(model)) continue;
        try { return await complete({ model, system, user, maxTokens, timeoutMs: timeoutMs ?? (kind === "write" ? 110000 : 40000), signal }); }
        catch (e) { if (e instanceof LlmError && e.code === "ai_model") { last = e; dead.add(model); continue; } throw e; }
      }
      throw last || new LlmError("The AI model name is not available. The administrator can change it in the secrets AI_MODEL_WRITE and AI_MODEL_FAST.", 503, "ai_model");
    }
  };
}

interface Search { query: string; count: number; }
const BAD_TYPES = ["Published Erratum", "Retraction of Publication", "Retracted Publication", "Comment", "Letter", "News", "Editorial"];
const usable = (r: Rec) => r.abstract.length >= 80 && r.title && !r.retracted && !r.types.some((t) => BAD_TYPES.includes(t));

/** Run the queries, take the best matches of each in turn, and load their records. */
async function retrieve(ctx: Ctx, queries: string[], o: { perQuery: number; cap: number; since?: number; reviewsOnly?: boolean; fallback?: string }): Promise<{ recs: Rec[]; searches: Search[] }> {
  const searches: Search[] = [];
  const lists: string[][] = [];
  for (const q of queries) {
    const r = await ctx.pm.search(q, { retmax: o.perQuery, since: o.since, reviewsOnly: o.reviewsOnly });
    searches.push({ query: q, count: r.count });
    lists.push(r.ids);
  }
  if (!lists.some((l) => l.length) && o.fallback) {
    const r = await ctx.pm.search(o.fallback, { retmax: o.perQuery, since: o.since, reviewsOnly: o.reviewsOnly });
    searches.push({ query: o.fallback, count: r.count });
    lists.push(r.ids);
  }
  const ids: string[] = [];
  for (let i = 0; ids.length < o.cap * 2 && lists.some((l) => i < l.length); i++) for (const l of lists) if (i < l.length && !ids.includes(l[i])) ids.push(l[i]);
  if (!ids.length) return { recs: [], searches };
  const got = await ctx.pm.records(ids.slice(0, o.cap * 2));
  const recs = ids.map((id) => got.get(id)).filter((r): r is Rec => !!r && usable(r)).slice(0, o.cap);
  return { recs, searches };
}

const labelled = (recs: Rec[]) => recs.map((rec, i) => ({ id: "R" + (i + 1), rec }));
const idMaps = (items: { id: string; rec: Rec }[]) => ({
  toPmid: new Map(items.map((x) => [x.id, x.rec.pmid] as [string, string])),
  toId: new Map(items.map((x) => [x.rec.pmid, x.id] as [string, string])),
  byPmid: new Map(items.map((x) => [x.rec.pmid, x.rec] as [string, Rec]))
});
const toRForm = (text: string, toId: Map<string, string>) => text.replace(/\[@(\d+)\]/g, (_m, p: string) => (toId.has(p) ? `[${toId.get(p)}]` : ""));

export interface Issue { pmid: string; claim: string; problem: string; note: string; }

/** Check every cited claim against its abstract, repair what fails, and check again. */
async function checked(ctx: Ctx, text: string, items: { id: string; rec: Rec }[], canRepair: boolean): Promise<{ text: string; issues: Issue[]; checked: number | null; repaired: boolean }> {
  const m = idMaps(items);
  const verify = async (t: string) => {
    const cited = citedIn(t).map((p) => ({ id: m.toId.get(p) || "", rec: m.byPmid.get(p) as Rec })).filter((x) => x.id && x.rec);
    if (!cited.length) return { issues: [] as { ref: string; claim: string; problem: string; note: string }[], n: 0 };
    const r = await ctx.ask("fast", P.VERIFY_SYSTEM, P.verifyUser(toRForm(t, m.toId), cited), 1500);
    const j = extractJson<{ checked?: number; issues?: { ref?: string; claim?: string; problem?: string; note?: string }[] }>(r.text);
    if (!j) return null;
    const valid = new Set(cited.map((c) => c.id));
    const issues = (j.issues || []).filter((i) => i && typeof i.ref === "string" && valid.has(i.ref) && typeof i.claim === "string")
      .map((i) => ({ ref: i.ref as string, claim: str(i.claim, 200), problem: str(i.problem, 40) || "not in abstract", note: str(i.note, 300) })).slice(0, 12);
    return { issues, n: Number.isFinite(j.checked) ? Number(j.checked) : cited.length };
  };
  const asIssues = (list: { ref: string; claim: string; problem: string; note: string }[]): Issue[] => list.map((i) => ({ pmid: m.toPmid.get(i.ref) || "", claim: i.claim, problem: i.problem, note: i.note }));

  if (ctx.elapsed() > 85000) return { text, issues: [], checked: null, repaired: false };
  let v;
  try { v = await verify(text); } catch (e) { if (e instanceof LlmError && (e.code === "ai_key" || e.code === "ai_billing")) throw e; v = null; }
  if (!v) return { text, issues: [], checked: null, repaired: false };
  if (!v.issues.length || !canRepair || ctx.elapsed() > 70000) return { text, issues: asIssues(v.issues), checked: v.n, repaired: false };

  try {
    const r = await ctx.ask("write", P.REPAIR_SYSTEM, P.repairUser(toRForm(text, m.toId), v.issues, items), 4500);
    const conv = convertMarkers(r.text, m.toPmid);
    const fixed = conv.text.trim();
    if (!fixed || fixed.length < text.length * 0.5 || r.truncated) return { text, issues: asIssues(v.issues), checked: v.n, repaired: false };
    const again = ctx.elapsed() < 100000 ? await verify(fixed).catch(() => null) : null;
    return { text: fixed, issues: again ? asIssues(again.issues) : [], checked: again ? again.n : null, repaired: true };
  } catch (e) {
    if (e instanceof LlmError && (e.code === "ai_key" || e.code === "ai_billing")) throw e;
    return { text, issues: asIssues(v.issues), checked: v.n, repaired: false };
  }
}

/** write with the records, make sure the citations are real, check them */
async function writeCited(ctx: Ctx, system: string, userOf: (block: string) => string, items: { id: string; rec: Rec }[], maxTokens: number, canRepair: boolean) {
  const m = idMaps(items);
  const block = P.recordsBlock(items);
  let r = await ctx.ask("write", system, userOf(block), maxTokens);
  let conv = convertMarkers(r.text, m.toPmid);
  if (!conv.used.length && items.length) {
    r = await ctx.ask("write", system, userOf(block) + "\n\nReminder: cite the records with markers such as [R3] directly after each claim they support.", maxTokens);
    conv = convertMarkers(r.text, m.toPmid);
  }
  let text = r.truncated ? trimToSentence(conv.text) : conv.text;
  const notes: string[] = [];
  if (r.truncated) notes.push("The text was cut at the length limit.");
  if (!conv.used.length) notes.push("The assistant did not cite any record.");
  const c = await checked(ctx, text, items, canRepair);
  text = c.text;
  const refs: Record<string, PublicRef> = {};
  for (const p of citedIn(text)) { const rec = m.byPmid.get(p); if (rec) refs[p] = publicRef(rec); }
  return { text, refs, issues: c.issues, checked: c.checked, repaired: c.repaired, notes, dropped: conv.dropped };
}

/* ---------- ask ---------- */
async function ask(input: Record<string, unknown>, ctx: Ctx) {
  const question = str(input.question, 1500);
  if (question.length < 4) throw new HttpError(400, "bad_request", "Write your question first.");
  const length = oneOf(input.length, ["auto", "brief", "standard", "detailed"] as const, "auto");
  const lang = oneOf(input.lang, ["auto", "en", "ar"] as const, "auto");
  const since = year(input.since);
  const reviewsOnly = input.reviewsOnly === true;
  const history = (Array.isArray(input.history) ? input.history : []).slice(-3)
    .map((h: { q?: unknown; a?: unknown }) => ({ q: str(h?.q, 600), a: str(h?.a, 1500) })).filter((h) => h.q && h.a);

  const planned = extractJson<{ scientific?: boolean; reply?: string; queries?: unknown[]; length?: string }>(
    (await ctx.ask("fast", P.PLAN_SYSTEM, P.planUser(question, history, since), 700)).text);
  if (planned && planned.scientific === false) {
    return { answer: str(planned.reply, 600) || "I answer scientific questions with evidence from PubMed. Please ask a question about biology, zoology, medicine or another science.", refs: {}, issues: [], searches: [], read: 0, offTopic: true };
  }
  let queries = (planned?.queries || []).map(cleanQuery).filter(Boolean).slice(0, 3);
  const ascii = /^[\x20-\x7e]+$/.test(question);
  const fallback = ascii ? cleanQuery(question.replace(/[?!.,"()]/g, " ")) : "";
  if (!queries.length && ascii) queries = [fallback];
  if (!queries.length) throw new HttpError(502, "plan", "The question could not be turned into a PubMed search. Please rephrase it in a few clear words.");

  const { recs, searches } = await retrieve(ctx, queries, { perQuery: 12, cap: 20, since, reviewsOnly, fallback });
  if (!recs.length) return { answer: "", noRecords: true, refs: {}, issues: [], searches, read: 0 };

  const items = labelled(recs);
  const maxTokens = { brief: 600, standard: 1300, detailed: 2800, auto: 2800 }[length];
  const w = await writeCited(ctx, P.answerSystem(length, lang), (block) => P.answerUser(question, history, block), items, maxTokens, true);
  return { answer: w.text, refs: w.refs, issues: w.issues, checked: w.checked, repaired: w.repaired, notes: w.notes, searches, read: recs.length, advised: planned?.length || null };
}

/* ---------- review article ---------- */
const SECTIONS_FOR: Record<number, number> = { 1500: 4, 3000: 6, 5000: 8 };

async function reviewPlan(input: Record<string, unknown>, ctx: Ctx) {
  const topic = str(input.topic, 400);
  if (topic.length < 6) throw new HttpError(400, "bad_request", "Describe the topic of the review first.");
  const words = [1500, 3000, 5000].includes(Number(input.words)) ? Number(input.words) : 3000;
  const lang = oneOf(input.lang, ["en", "ar"] as const, "en");
  const notes = str(input.notes, 600);
  const n = SECTIONS_FOR[words];
  type Plan = { title?: string; keywords?: unknown[]; sections?: { kind?: string; heading?: string; brief?: string; queries?: unknown[]; words?: number }[] };
  let plan: Plan | null = null;
  for (let attempt = 0; attempt < 2 && !plan; attempt++) {
    const r = await ctx.ask("write", P.REVIEW_PLAN_SYSTEM, P.reviewPlanUser(topic, words, lang, notes, n), 3000, 80000);
    const j = extractJson<Plan>(r.text);
    if (j && Array.isArray(j.sections) && j.sections.length >= 3) plan = j;
  }
  if (!plan) throw new HttpError(502, "plan", "The outline of the review could not be prepared. Please try again.");
  const raw = plan.sections!.slice(0, 10);
  const sections = raw.map((s, i) => {
    const kind = i === 0 ? "intro" : i === raw.length - 1 ? "conclusion" : "body";
    return {
      id: "s" + (i + 1), kind,
      heading: str(s.heading, 120) || (kind === "intro" ? "Introduction" : kind === "conclusion" ? "Conclusion" : "Section " + (i + 1)),
      brief: str(s.brief, 400),
      queries: kind === "conclusion" ? [] : (s.queries || []).map(cleanQuery).filter(Boolean).slice(0, 2),
      words: Math.min(900, Math.max(150, Math.round(Number(s.words) || words / n)))
    };
  });
  const keywords = (plan.keywords || []).map((k) => str(k, 60)).filter(Boolean).slice(0, 8);
  return { title: str(plan.title, 200) || topic, keywords, sections, words, lang };
}

async function reviewSection(input: Record<string, unknown>, ctx: Ctx) {
  const s = (input.section || {}) as Record<string, unknown>;
  const kind = oneOf(s.kind, ["intro", "body", "conclusion"] as const, "body");
  const heading = str(s.heading, 120), brief = str(s.brief, 400);
  const title = str(input.title, 200), topic = str(input.topic, 400);
  const words = Math.min(900, Math.max(150, Math.round(Number(s.words) || 400)));
  if (!heading || !title) throw new HttpError(400, "bad_request", "The section is incomplete.");
  const lang = oneOf(input.lang, ["en", "ar"] as const, "en");
  const since = year(input.since);
  const outline = (Array.isArray(input.outline) ? input.outline : []).slice(0, 10).map((o: { heading?: unknown; brief?: unknown }) => ({ heading: str(o?.heading, 120), brief: str(o?.brief, 300) })).filter((o) => o.heading);
  const queries = (Array.isArray(s.queries) ? s.queries : []).map(cleanQuery).filter(Boolean).slice(0, 2);
  const reuse = (Array.isArray(input.reuse) ? input.reuse : []).map((x) => String(x)).filter((x) => /^\d{1,9}$/.test(x)).slice(0, 40);
  const previous = kind === "conclusion" ? stripMarkers(str(input.previous, 36000)) : "";

  let recs: Rec[] = [], searches: Search[] = [];
  if (kind !== "conclusion") {
    if (!queries.length) throw new HttpError(400, "bad_request", "The section has no search.");
    ({ recs, searches } = await retrieve(ctx, queries, { perQuery: 12, cap: 18, since }));
  }
  if (reuse.length) {
    const have = new Set(recs.map((r) => r.pmid));
    const got = await ctx.pm.records(reuse.filter((p) => !have.has(p)));
    for (const p of reuse) { const r = got.get(p); if (r && usable(r)) recs.push(r); }
    recs = recs.slice(0, kind === "conclusion" ? 40 : 28);
  }
  if (!recs.length) return { markdown: "", empty: true, refs: {}, issues: [], searches, read: 0 };

  const items = labelled(recs);
  const w = await writeCited(ctx, P.sectionSystem(lang),
    (block) => P.sectionUser({ title, topic, heading, brief, kind, words, outline, block, previous }), items,
    Math.min(4200, Math.round(words * 2.6) + 500), true);
  return { markdown: w.text, refs: w.refs, issues: w.issues, checked: w.checked, repaired: w.repaired, notes: w.notes, searches, read: recs.length };
}

async function reviewAbstract(input: Record<string, unknown>, ctx: Ctx) {
  const title = str(input.title, 200), text = stripMarkers(str(input.text, 42000));
  if (!title || text.length < 400) throw new HttpError(400, "bad_request", "There is not enough text for an abstract.");
  const r = await ctx.ask("write", P.ABSTRACT_SYSTEM, `Title: ${title}\n\n<text>\n${text}\n</text>`, 1200, 60000);
  const j = extractJson<{ abstract?: string; keywords?: unknown[] }>(r.text);
  const abstract = str(j?.abstract, 3000);
  if (!abstract) throw new HttpError(502, "abstract", "The abstract could not be written. Please try again.");
  return { abstract, keywords: (j?.keywords || []).map((k) => str(k, 60)).filter(Boolean).slice(0, 8) };
}
