// PubMed access through NCBI E-utilities (esearch + efetch). Pure TypeScript, no Deno-only APIs,
// so it can be tested with Node and run in a Supabase Edge Function.

export interface Rec {
  pmid: string;
  title: string;
  abstract: string;
  authors: string[];      // "Smith AB"
  journal: string;
  year: string;
  volume: string;
  issue: string;
  pages: string;
  doi: string;
  pmc: string;
  types: string[];        // publication types as PubMed names them
  retracted: boolean;
}

export interface PubMedOptions {
  fetch?: typeof fetch;
  apiKey?: string;
  email?: string;
  tool?: string;
  sleep?: (ms: number) => Promise<void>;
  gapMs?: number;
  signal?: AbortSignal;
}

const BASE = "https://eutils.ncbi.nlm.nih.gov/entrez/eutils/";

/* ---------- XML helpers (PubMed XML is regular, so small helpers are enough) ---------- */
const ENTITIES: Record<string, string> = { amp: "&", lt: "<", gt: ">", quot: '"', apos: "'", nbsp: " " };
export function decode(s: string): string {
  return s.replace(/&(#x[0-9a-f]+|#\d+|[a-z]+);/gi, (m, e: string) => {
    if (e[0] === "#") {
      const code = e[1].toLowerCase() === "x" ? parseInt(e.slice(2), 16) : parseInt(e.slice(1), 10);
      return Number.isFinite(code) && code > 0 && code < 0x110000 ? String.fromCodePoint(code) : "";
    }
    return ENTITIES[e.toLowerCase()] ?? m;
  });
}
const text = (xml: string) => decode(xml.replace(/<[^>]+>/g, "")).replace(/\s+/g, " ").trim();
function first(xml: string, tag: string): string {
  const m = xml.match(new RegExp(`<${tag}(?:\\s[^>]*)?>([\\s\\S]*?)</${tag}>`));
  return m ? m[1] : "";
}
function all(xml: string, tag: string): { attrs: string; body: string }[] {
  const out: { attrs: string; body: string }[] = [];
  const re = new RegExp(`<${tag}((?:\\s[^>]*)?)>([\\s\\S]*?)</${tag}>`, "g");
  let m: RegExpExecArray | null;
  while ((m = re.exec(xml))) out.push({ attrs: m[1] || "", body: m[2] });
  return out;
}
const attr = (attrs: string, name: string) => (attrs.match(new RegExp(`${name}="([^"]*)"`)) || [])[1] || "";

export function parseArticles(xml: string): Rec[] {
  const out: Rec[] = [];
  for (const { body: art } of all(xml, "PubmedArticle")) {
    const cit = first(art, "MedlineCitation");
    const pmid = text(first(cit, "PMID"));
    if (!/^\d+$/.test(pmid)) continue;
    const article = first(cit, "Article");
    const journalBlock = first(article, "Journal");
    const issue = first(journalBlock, "JournalIssue");
    const pubDate = first(issue, "PubDate");
    let year = text(first(pubDate, "Year"));
    if (!year) year = (text(first(pubDate, "MedlineDate")).match(/\d{4}/) || [""])[0];
    if (!year) year = text(first(first(article, "ArticleDate"), "Year"));
    const abstractBlock = first(article, "Abstract");
    const abstract = all(abstractBlock, "AbstractText").map(({ attrs, body }) => {
      const label = attr(attrs, "Label");
      const t = text(body);
      return t ? (label ? `${label}: ${t}` : t) : "";
    }).filter(Boolean).join("\n");
    const authors = all(first(article, "AuthorList"), "Author").map(({ body }) => {
      const last = text(first(body, "LastName"));
      if (!last) return text(first(body, "CollectiveName"));
      const ini = text(first(body, "Initials"));
      return ini ? `${last} ${ini}` : last;
    }).filter(Boolean);
    const ids = all(first(art, "PubmedData"), "ArticleId");
    const idOf = (type: string) => text((ids.find((i) => attr(i.attrs, "IdType") === type) || { body: "" }).body);
    let doi = idOf("doi");
    if (!doi) {
      const el = all(article, "ELocationID").find((e) => attr(e.attrs, "EIdType") === "doi");
      if (el) doi = text(el.body);
    }
    const types = all(first(article, "PublicationTypeList"), "PublicationType").map((t) => text(t.body)).filter(Boolean);
    const corrections = all(first(cit, "CommentsCorrectionsList"), "CommentsCorrections").map((c) => attr(c.attrs, "RefType"));
    const retracted = types.includes("Retracted Publication") || corrections.includes("RetractionIn");
    out.push({
      pmid,
      title: text(first(article, "ArticleTitle")).replace(/^\[|\]$/g, ""),
      abstract,
      authors,
      journal: text(first(journalBlock, "ISOAbbreviation")) || text(first(journalBlock, "Title")),
      year,
      volume: text(first(issue, "Volume")),
      issue: text(first(issue, "Issue")),
      pages: text(first(first(article, "Pagination"), "MedlinePgn")),
      doi,
      pmc: idOf("pmc"),
      types,
      retracted
    });
  }
  return out;
}

/* ---------- reference text (Vancouver style, as PubMed itself shows it) ---------- */
export function vancouver(r: Rec): string {
  const who = r.authors.length > 6 ? r.authors.slice(0, 6).join(", ") + ", et al" : r.authors.join(", ");
  const title = r.title.replace(/[.\s]+$/, "");
  const where = [r.journal, r.year && (r.volume ? `${r.year};${r.volume}${r.issue ? `(${r.issue})` : ""}${r.pages ? `:${r.pages}` : ""}` : r.year)]
    .filter(Boolean).join(". ");
  return [who && who + ".", title + ".", where && where + ".", r.doi && `doi:${r.doi}`, `PMID: ${r.pmid}`].filter(Boolean).join(" ");
}

export interface PublicRef {
  pmid: string; title: string; authors: string[]; journal: string; year: string;
  doi: string; pmc: string; type: string; citation: string;
}
const TYPE_ORDER = ["Meta-Analysis", "Systematic Review", "Review", "Randomized Controlled Trial", "Clinical Trial", "Case Reports", "Journal Article"];
export function studyType(types: string[]): string {
  for (const t of TYPE_ORDER) if (types.includes(t)) return t;
  return types.find((t) => !/^(Research Support|Comparative Study|Evaluation Study|Validation Study|Multicenter Study|Observational Study)/.test(t)) || "Article";
}
export function publicRef(r: Rec): PublicRef {
  return { pmid: r.pmid, title: r.title, authors: r.authors, journal: r.journal, year: r.year, doi: r.doi, pmc: r.pmc, type: studyType(r.types), citation: vancouver(r) };
}

/* ---------- the client ---------- */
export class PubMedError extends Error {}

export class PubMed {
  private o: PubMedOptions;
  private f: typeof fetch;
  private sleep: (ms: number) => Promise<void>;
  private gap: number;
  private last = 0;
  private cache = new Map<string, Rec>();
  constructor(o: PubMedOptions = {}) {
    this.o = o;
    this.f = o.fetch || fetch;
    this.sleep = o.sleep || ((ms) => new Promise((r) => setTimeout(r, ms)));
    this.gap = o.gapMs ?? (o.apiKey ? 120 : 380);   // NCBI allows 3 requests a second (10 with a key)
  }

  private async get(path: string, params: Record<string, string>): Promise<string> {
    const q = new URLSearchParams({ ...params, tool: this.o.tool || "zoology-fayoum-portal" });
    if (this.o.email) q.set("email", this.o.email);
    if (this.o.apiKey) q.set("api_key", this.o.apiKey);
    let lastError = "";
    for (let attempt = 0; attempt < 4; attempt++) {
      const wait = this.last + this.gap - Date.now();
      if (wait > 0) await this.sleep(wait);
      this.last = Date.now();
      try {
        const res = await this.f(BASE + path + "?" + q.toString(), { signal: this.o.signal ?? AbortSignal.timeout(25000) });
        const body = await res.text();
        const limited = res.status === 429 || /API rate limit exceeded/i.test(body.slice(0, 300));
        if (res.ok && !limited) return body;
        lastError = limited ? "rate limit" : `HTTP ${res.status}`;
        if (!limited && res.status < 500) break;
      } catch (e) {
        lastError = (e as Error).message || "network";
        if ((e as Error).name === "AbortError") break;
      }
      await this.sleep(900 * (attempt + 1));
    }
    throw new PubMedError(`PubMed did not answer (${lastError}).`);
  }

  /** ids of the best matches, newest filters applied. Retracted papers and errata never come back. */
  async search(term: string, opt: { retmax?: number; since?: number; reviewsOnly?: boolean } = {}): Promise<{ ids: string[]; count: number; query: string }> {
    let query = `(${term.trim()}) AND hasabstract[text] NOT ("retracted publication"[pt] OR "retraction of publication"[pt] OR "published erratum"[pt])`;
    if (opt.reviewsOnly) query = `(${term.trim()}) AND (review[pt] OR "systematic review"[pt] OR meta-analysis[pt]) AND hasabstract[text] NOT ("retracted publication"[pt] OR "retraction of publication"[pt] OR "published erratum"[pt])`;
    const params: Record<string, string> = { db: "pubmed", term: query, retmode: "json", retmax: String(opt.retmax ?? 12), sort: "relevance" };
    if (opt.since && opt.since > 1800 && opt.since < 3000) Object.assign(params, { datetype: "pdat", mindate: String(opt.since), maxdate: "3000" });
    const body = await this.get("esearch.fcgi", params);
    let j: { esearchresult?: { idlist?: string[]; count?: string; ERROR?: string } };
    try { j = JSON.parse(body); } catch { throw new PubMedError("PubMed sent an answer that could not be read."); }
    const r = j.esearchresult;
    if (!r || r.ERROR) return { ids: [], count: 0, query };
    return { ids: (r.idlist || []).filter((x) => /^\d+$/.test(x)), count: Number(r.count || 0), query };
  }

  /** full records (title, abstract, authors, ...) for the ids; the ones seen before come from memory */
  async records(ids: string[]): Promise<Map<string, Rec>> {
    const out = new Map<string, Rec>();
    const need: string[] = [];
    for (const id of ids) {
      const c = this.cache.get(id);
      if (c) out.set(id, c); else if (/^\d+$/.test(id) && !need.includes(id)) need.push(id);
    }
    for (let i = 0; i < need.length; i += 40) {
      const chunk = need.slice(i, i + 40);
      const xml = await this.get("efetch.fcgi", { db: "pubmed", id: chunk.join(","), retmode: "xml", rettype: "abstract" });
      for (const rec of parseArticles(xml)) { this.cache.set(rec.pmid, rec); out.set(rec.pmid, rec); }
    }
    return out;
  }
}
