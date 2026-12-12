import type { IEmbeddingProvider } from "../../lib/providers/embeddingProvider.js";
import { logger } from "../../lib/logger.js";

export async function embedChunkTexts(
  texts: string[],
  provider: IEmbeddingProvider | null,
): Promise<number[][] | null> {
  if (!provider) {
    logger.info({ count: texts.length }, "embedding provider unavailable");
    return null;
  }
  if (texts.length === 0) return [];
  try {
    const vectors = await provider.embed(texts);
    if (vectors.length !== texts.length) {
      throw new Error(`embedding count mismatch: ${vectors.length} vs ${texts.length}`);
    }
    return vectors;
  } catch (err) {
    logger.warn({ err, count: texts.length }, "embedding generation failed");
    return null;
  }
}