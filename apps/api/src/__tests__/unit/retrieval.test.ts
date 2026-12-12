import { describe, it, expect } from "vitest";
import { cosineSimilarity, rankBySimilarity, type RetrievalCandidate } from "../../modules/documents/retrieval.js";

describe("cosineSimilarity", () => {
  it("identical normalized vectors → 1.0", () => {
    const v = [0.6, 0.8];
    expect(cosineSimilarity(v, v)).toBeCloseTo(1.0, 6);
  });

  it("orthogonal vectors → 0", () => {
    expect(cosineSimilarity([1, 0], [0, 1])).toBeCloseTo(0, 6);
  });

  it("empty input → 0", () => {
    expect(cosineSimilarity([], [])).toBe(0);
    expect(cosineSimilarity([1, 0], [])).toBe(0);
  });

  it("length mismatch → 0", () => {
    expect(cosineSimilarity([1, 0], [1, 0, 0])).toBe(0);
  });
});

describe("rankBySimilarity", () => {
  const c1: RetrievalCandidate = {
    chunkId: "c1",
    documentId: "d1",
    text: "alpha text",
    position: 0,
    embedding: [1, 0, 0],
  };
  const c2: RetrievalCandidate = {
    chunkId: "c2",
    documentId: "d1",
    text: "beta text",
    position: 1,
    embedding: [0, 1, 0],
  };
  const c3: RetrievalCandidate = {
    chunkId: "c3",
    documentId: "d2",
    text: "gamma text",
    position: 0,
    embedding: [0.6, 0.8, 0],
  };
  const c4: RetrievalCandidate = {
    chunkId: "c4",
    documentId: "d2",
    text: "no embedding",
    position: 1,
    embedding: [], // empty
  };

  it("returns top-K sorted descending by score", () => {
    const results = rankBySimilarity([1, 0, 0], [c2, c1, c3], 3);
    expect(results).toHaveLength(3);
    expect(results[0].chunkId).toBe("c1"); // score 1.0
    expect(results[1].chunkId).toBe("c3"); // score 0.6
    expect(results[2].chunkId).toBe("c2"); // score 0.0
    expect(results[0].score).toBeCloseTo(1.0, 6);
  });

  it("skips candidates with mismatched embedding length", () => {
    const results = rankBySimilarity([1, 0, 0], [c4, c1], 2);
    expect(results).toHaveLength(1);
    expect(results[0].chunkId).toBe("c1");
  });

  it("respects topK limit", () => {
    const results = rankBySimilarity([1, 0, 0], [c1, c2, c3], 2);
    expect(results).toHaveLength(2);
  });
});