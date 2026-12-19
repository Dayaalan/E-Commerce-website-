/** pg_trgm-style trigram similarity, used by the demo catalog to mirror database search. */

function trigrams(word: string): Set<string> {
  const padded = `  ${word.toLowerCase()} `;
  const set = new Set<string>();
  for (let i = 0; i < padded.length - 2; i++) set.add(padded.slice(i, i + 3));
  return set;
}

export function similarity(a: string, b: string): number {
  const ta = trigrams(a);
  const tb = trigrams(b);
  let shared = 0;
  for (const t of ta) if (tb.has(t)) shared++;
  const union = ta.size + tb.size - shared;
  return union === 0 ? 0 : shared / union;
}

export function tokenize(text: string): string[] {
  return text
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[^\p{L}\p{N}\s.]/gu, " ")
    .split(/\s+/)
    .filter((t) => t.length > 0);
}

/**
 * Scores a document against a query. Every query token must match a document
 * token exactly, by prefix, or with trigram similarity >= threshold.
 * Returns 0 when the document does not match.
 */
export function fuzzyScore(query: string, doc: { primary: string; secondary: string }, threshold = 0.4): number {
  const qTokens = tokenize(query).filter((t) => t.length >= 2);
  if (qTokens.length === 0) return 0;
  const primary = tokenize(doc.primary);
  const secondary = tokenize(doc.secondary);
  let score = 0;
  for (const q of qTokens) {
    let best = 0;
    for (const [tokens, weight] of [[primary, 2], [secondary, 1]] as const) {
      for (const t of tokens) {
        const s = t === q ? 1 : t.startsWith(q) && q.length >= 3 ? 0.9 : similarity(q, t);
        if (s >= threshold) best = Math.max(best, s * weight);
      }
    }
    if (best === 0) return 0;
    score += best;
  }
  return score;
}
