/**
 * Pure cosine similarity for L2-normalized vectors.
 * Since inputs are normalized, dot product = cosine.
 * Returns 0 if either vector is empty or length mismatch.
 */
export function cosineSimilarity(a: number[], b: number[]): number {
  if (!a || !b || a.length === 0 || a.length !== b.length) return 0;
  let dot = 0;
  for (let i = 0; i < a.length; i++) dot += a[i] * b[i];
  return dot;
}

export type RetrievalCandidate = {
  chunkId: string;
  documentId: string;
  text: string;
  position: number;
  page?: number;
  embedding: number[];
};

export type RetrievalResult = {
  chunkId: string;
  documentId: string;
  text: string;
  position: number;
  page?: number;
  score: number;
};

export function rankBySimilarity(
  queryVec: number[],
  candidates: RetrievalCandidate[],
  topK: number,
): RetrievalResult[] {
  const scored: RetrievalResult[] = [];
  for (const c of candidates) {
    if (!c.embedding || c.embedding.length !== queryVec.length) continue;
    const score = cosineSimilarity(queryVec, c.embedding);
    scored.push({
      chunkId: c.chunkId,
      documentId: c.documentId,
      text: c.text,
      position: c.position,
      page: c.page,
      score,
    });
  }
  scored.sort((a, b) => b.score - a.score);
  return scored.slice(0, topK);
}