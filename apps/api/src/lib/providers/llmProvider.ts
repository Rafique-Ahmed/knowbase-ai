/**
 * LLM (answer generation) provider abstraction.
 *
 * Keep this interface ONLY in apps/api — do NOT export from packages/shared.
 *
 * Gemini free-tier constraint (see STEP-4 condition 4):
 * Development must use synthetic/public data only. Do NOT implement any code
 * path that sends real user documents to the free-tier Gemini API.
 */
export interface ILlmEvidence {
  text: string;
  documentId: string;
  page?: number;
}

export interface ILlmCitation {
  documentId: string;
  page?: number;
  quote?: string;
}

export interface ILlmProvider {
  answer(
    question: string,
    evidence: ILlmEvidence[],
  ): Promise<{ answer: string; citations: ILlmCitation[] }>;
}

export type LlmProviderName = "gemini" | "none";