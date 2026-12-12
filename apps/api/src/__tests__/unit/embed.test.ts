import { describe, it, expect, vi } from "vitest";
import type { IEmbeddingProvider } from "../../lib/providers/embeddingProvider.js";
import { embedChunkTexts } from "../../modules/documents/embed.js";

describe("embedChunkTexts", () => {
  it("returns null when provider is null", async () => {
    const result = await embedChunkTexts(["hello", "world"], null);
    expect(result).toBeNull();
  });

  it("returns [] when texts is empty and provider exists", async () => {
    const fakeProvider = { embed: vi.fn().mockResolvedValue([]) } as IEmbeddingProvider;
    const result = await embedChunkTexts([], fakeProvider);
    expect(result).toEqual([]);
    expect(fakeProvider.embed).not.toHaveBeenCalled();
  });

  it("returns vectors when provider succeeds", async () => {
    const vecs = [[0.1, 0.2], [0.3, 0.4]];
    const fakeProvider = { embed: vi.fn().mockResolvedValue(vecs) } as IEmbeddingProvider;
    const result = await embedChunkTexts(["a", "b"], fakeProvider);
    expect(result).toEqual(vecs);
    expect(fakeProvider.embed).toHaveBeenCalledWith(["a", "b"]);
  });

  it("returns null when provider throws", async () => {
    const fakeProvider = {
      embed: vi.fn().mockRejectedValue(new Error("model down")),
    } as IEmbeddingProvider;
    const result = await embedChunkTexts(["a"], fakeProvider);
    expect(result).toBeNull();
  });

  it("returns null when provider returns wrong count", async () => {
    const fakeProvider = {
      embed: vi.fn().mockResolvedValue([[0.1, 0.2]]), // only 1 vector for 2 texts
    } as IEmbeddingProvider;
    const result = await embedChunkTexts(["a", "b"], fakeProvider);
    expect(result).toBeNull();
  });
});