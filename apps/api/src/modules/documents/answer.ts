import { logger } from "../../lib/logger.js";
import type {
  ILlmProvider,
  ILlmEvidence,
  ILlmCitation,
} from "../../lib/providers/llmProvider.js";
import type { RetrievalResult } from "./retrieval.js";

const CITATION_REGEX = /\[(\d+)\]/g;
const MAX_EVIDENCE = 10;

export type AnswerResult = {
  answer: string;
  citations: ILlmCitation[];
};

export function buildEvidence(retrieved: RetrievalResult[]): ILlmEvidence[] {
  return retrieved.slice(0, MAX_EVIDENCE).map((r, i) => ({
    index: i + 1,
    chunkId: r.chunkId,
    documentId: r.documentId,
    documentName:
      (r as unknown as { documentName?: string }).documentName ?? "unknown",
    text: r.text,
    page: r.page,
    score: r.score,
  }));
}

export function validateCitations(
  rawAnswer: string,
  evidence: ILlmEvidence[],
): { answer: string; citations: ILlmCitation[] } {
  if (evidence.length === 0) {
    return { answer: rawAnswer, citations: [] };
  }

  const validIndices = new Set<number>();
  CITATION_REGEX.lastIndex = 0;
  let match: RegExpExecArray | null;
  while ((match = CITATION_REGEX.exec(rawAnswer)) !== null) {
    const n = parseInt(match[1], 10);
    if (n >= 1 && n <= evidence.length) validIndices.add(n);
  }

  const cleanedAnswer = rawAnswer.replace(
    CITATION_REGEX,
    (m, numStr: string) => {
      const n = parseInt(numStr, 10);
      return n >= 1 && n <= evidence.length ? m : "";
    },
  );

  const citations: ILlmCitation[] = Array.from(validIndices)
    .sort((a, b) => a - b)
    .map((n) => {
      const ev = evidence[n - 1];
      return {
        index: n,
        chunkId: ev.chunkId,
        documentId: ev.documentId,
        documentName: ev.documentName,
        text: ev.text,
        page: ev.page,
        score: ev.score,
      };
    });

  return { answer: cleanedAnswer.trim(), citations };
}

export async function answerQuestion(
  question: string,
  retrieved: RetrievalResult[],
  provider: ILlmProvider | null,
): Promise<AnswerResult> {
  if (retrieved.length === 0) {
    return {
      answer: "I couldn't find any relevant information in this knowledge base.",
      citations: [],
    };
  }

  if (!provider) {
    throw new Error("LLM_UNAVAILABLE");
  }

  const evidence = buildEvidence(retrieved);

  try {
    const rawAnswer = await provider.answer(question, evidence);
    const validated = validateCitations(rawAnswer, evidence);
    logger.info(
      {
        evidenceCount: evidence.length,
        citationCount: validated.citations.length,
      },
      "answer generated",
    );
    return validated;
  } catch (err) {
    logger.warn({ err }, "LLM answer generation failed");
    throw new Error("LLM_ERROR", { cause: err });
  }
}
