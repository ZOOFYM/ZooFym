// Citation markers. The model cites records as [R3]; the server turns them into [@PMID] only when R3 is a record
// that really came from PubMed in this request. Anything else is removed.

export interface Converted { text: string; used: string[]; dropped: number; }

const GROUP = /\[\s*((?:R\s*\d+)(?:\s*(?:,|;|–|—|-|and|&)\s*(?:R\s*)?\d+)*)\s*\]/gi;

export function convertMarkers(input: string, idToPmid: Map<string, string>): Converted {
  const used: string[] = [];
  let dropped = 0;
  const text = input.replace(GROUP, (_all, inner: string) => {
    const nums: number[] = [];
    const parts = inner.split(/\s*(,|;|and|&)\s*/i).filter((p) => p && !/^(,|;|and|&)$/i.test(p));
    for (const p of parts) {
      const range = p.match(/^R?\s*(\d+)\s*[–—-]\s*R?\s*(\d+)$/i);
      if (range) {
        const a = Number(range[1]), b = Number(range[2]);
        if (a <= b && b - a < 30) for (let k = a; k <= b; k++) nums.push(k);
        continue;
      }
      const one = p.match(/R?\s*(\d+)/i);
      if (one) nums.push(Number(one[1]));
    }
    const marks: string[] = [];
    for (const n of nums) {
      const pmid = idToPmid.get("R" + n);
      if (!pmid) { dropped++; continue; }
      if (!marks.includes(pmid)) marks.push(pmid);
      if (!used.includes(pmid)) used.push(pmid);
    }
    return marks.map((p) => `[@${p}]`).join("");
  });
  // any leftover "(R4)" or "[R4" fragments the model invented
  const cleaned = text.replace(/\s*\(\s*R\d+(?:\s*[,;]\s*R\d+)*\s*\)/g, () => { dropped++; return ""; }).replace(/ +([.,;:])/g, "$1");
  return { text: cleaned, used, dropped };
}

/** PMIDs in order of first appearance in text that uses [@PMID] markers */
export function citedIn(text: string): string[] {
  const out: string[] = [];
  for (const m of text.matchAll(/\[@(\d+)\]/g)) if (!out.includes(m[1])) out.push(m[1]);
  return out;
}

/** The same text with every marker removed (used for abstracts and summaries) */
export const stripMarkers = (text: string) => text.replace(/\s*(?:\[@\d+\])+/g, "").replace(/\s*\[R\d+(?:\s*[,;]\s*R?\d+)*\]/g, "");

export function wordCount(s: string): number {
  return (s.replace(/\[@\d+\]/g, "").match(/[\p{L}\p{N}][\p{L}\p{N}'’-]*/gu) || []).length;
}

/** When the model ran out of room, cut back to the last complete sentence so the text never ends mid-way. */
export function trimToSentence(s: string): string {
  const m = s.match(/^[\s\S]*[.!?؟](?:\[@\d+\])*["”')\]]?/);
  return m && m[0].length >= 20 ? m[0] : s;
}
