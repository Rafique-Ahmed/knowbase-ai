import { describe, it, expect } from "vitest";
import {
  buildEvidence,
  validateCitations,
  answerQuestion,
} from "../../modules/documents/answer.js";
import type {
  ILlmEvidence,
  ILlmProvider,
} from "../../lib/providers/llmProvider.js";
import type { RetrievalResult } from "../../modules/documents/retrieval.js";

const makeRetrievalResult = (i: number): RetrievalResult => ({
  chunkId: `chunk-${i}`,
  documentId: `doc-${i}`,
  text: `Text content ${i}`,
  position: i,
  score: 0.9 - i * 0.1,
});

const makeEvidence = (i: number): ILlmEvidence => ({
  index: i,
  chunkId: `chunk-${i}`,
  documentId: `doc-${i}`,
  documentName: `file-${i}.pdf`,
  text: `Text content ${i}`,
  score: 0.9 - i * 0.1,
});

describe("answer orchestrator", () => {
  describe("buildEvidence", () => {
    it("assigns 1-based indices", () => {
      const retrieved = [makeRetrievalResult(1), makeRetrievalResult(2)];
      const evidence = buildEvidence(retrieved);
      expect(evidence[0].index).toBe(1);
      expect(evidence[1].index).toBe(2);
    });

    it("caps at 10 evidence items", () => {
      const retrieved = Array.from({ length: 15 }, (_, i) =>
        makeRetrievalResult(i + 1),
      );
      const evidence = buildEvidence(retrieved);
      expect(evidence.length).toBe(10);
    });
  });

  describe("validateCitations", () => {
    it("extracts valid [N] and maps to evidence", () => {
      const evidence = [makeEvidence(1), makeEvidence(2), makeEvidence(3)];
      const result = validateCitations("Answer [1] and [3].", evidence);
      expect(result.citations).toHaveLength(2);
      expect(result.citations.map((c) => c.index)).toEqual([1, 3]);
      expect(result.citations[0].chunkId).toBe("chunk-1");
      expect(result.citations[1].chunkId).toBe("chunk-3");
    });

    it("strips out-of-range [N] from answer text", () => {
      const evidence = [makeEvidence(1), makeEvidence(2)];
      const result = validateCitations("Answer [1] and [99] and [2].", evidence);
      expect(result.answer).toContain("[1]");
      expect(result.answer).toContain("[2]");
      expect(result.answer).not.toContain("[99]");
      expect(result.citations).toHaveLength(2);
    });

    it("returns empty citations when no [N] tokens", () => {
      const evidence = [makeEvidence(1)];
      const result = validateCitations("No citations here.", evidence);
      expect(result.citations).toEqual([]);
      expect(result.answer).toBe("No citations here.");
    });

    it("deduplicates repeated [N]", () => {
      const evidence = [makeEvidence(1), makeEvidence(2)];
      const result = validateCitations("Answer [1] and again [1].", evidence);
      expect(result.citations).toHaveLength(1);
    });

    it("handles the not-found response correctly", () => {
      const evidence = [makeEvidence(1)];
      const result = validateCitations(
        "I could not find this information in the provided documents.",
        evidence,
      );
      expect(result.citations).toEqual([]);
      expect(result.answer).toContain("could not find");
    });
  });

  describe("answerQuestion", () => {
    it("returns fallback for empty retrieved", async () => {
      const fakeProvider: ILlmProvider = {
        answer: () => {
          throw new Error("should not be called");
        },
      };
      const result = await answerQuestion("test", [], fakeProvider);
      expect(result.answer).toContain("couldn't find");
      expect(result.citations).toEqual([]);
    });

    it("throws LLM_UNAVAILABLE when provider is null", async () => {
      const retrieved = [makeRetrievalResult(1)];
      await expect(
        answerQuestion("test", retrieved, null),
      ).rejects.toThrow("LLM_UNAVAILABLE");
    });

    it("throws LLM_ERROR when provider throws", async () => {
      const retrieved = [makeRetrievalResult(1)];
      const fakeProvider: ILlmProvider = {
        answer: async () => {
          throw new Error("api down");
        },
      };
      await expect(
        answerQuestion("test", retrieved, fakeProvider),
      ).rejects.toThrow("LLM_ERROR");
    });

    it("returns validated answer and citations on success", async () => {
      const retrieved = [makeRetrievalResult(1), makeRetrievalResult(2)];
      const fakeProvider: ILlmProvider = {
        answer: async () => "The answer is [1] and [2].",
      };
      const result = await answerQuestion("test", retrieved, fakeProvider);
      expect(result.answer).toBe("The answer is [1] and [2].");
      expect(result.citations).toHaveLength(2);
    });
  });
});