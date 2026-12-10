/**
 * Embedding provider abstraction.
 *
 * Keep this interface ONLY in apps/api — do NOT export from packages/shared.
 *
 * Gemini free-tier constraint (see STEP-4 condition 4):
 * Development must use synthetic/public PDFs only. Do NOT implement any code
 * path that sends real user documents to the free-tier Gemini API. Guard the
 * provider factory with NODE_ENV !== 'production' or an equivalent check.
 */
export interface IEmbeddingProvider {
  embed(texts: string[]): Promise<number[][]>;
  dimensions?: number;
}

export type EmbeddingProviderName = "gemini" | "transformers" | "none";