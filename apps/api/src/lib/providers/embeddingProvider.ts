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

import { pipeline } from "@huggingface/transformers";

type FeatureExtractor = (
  texts: string | string[],
  options: { pooling: "mean"; normalize: boolean },
) => Promise<{ tolist(): number[][] }>;

export class TransformersEmbeddingProvider implements IEmbeddingProvider {
  readonly dimensions = 384;
  private extractorPromise: Promise<FeatureExtractor> | null = null;

  private getExtractor(): Promise<FeatureExtractor> {
    if (!this.extractorPromise) {
      this.extractorPromise = pipeline(
        "feature-extraction",
        "Xenova/all-MiniLM-L6-v2",
      ) as unknown as Promise<FeatureExtractor>;
    }
    return this.extractorPromise;
  }

  async embed(texts: string[]): Promise<number[][]> {
    if (texts.length === 0) return [];
    const extractor = await this.getExtractor();
    const BATCH = 32;
    const all: number[][] = [];
    for (let i = 0; i < texts.length; i += BATCH) {
      const batch = texts.slice(i, i + BATCH);
      // oxlint-disable-next-line no-await-in-loop — sequential batching keeps memory bounded
      const tensor = await extractor(batch, { pooling: "mean", normalize: true });
      const rows = tensor.tolist();
      if (rows.length !== batch.length) {
        throw new Error(`Extractor returned ${rows.length} vectors for ${batch.length} inputs`);
      }
      all.push(...rows);
    }
    return all;
  }
}

export function createEmbeddingProvider(): IEmbeddingProvider | null {
  if (process.env.NODE_ENV === "test") return null;
  return new TransformersEmbeddingProvider();
}