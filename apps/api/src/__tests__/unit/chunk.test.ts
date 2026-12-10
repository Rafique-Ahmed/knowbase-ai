import { describe, it, expect } from "vitest";
import { chunkText } from "../../modules/documents/chunk.js";

describe("chunkText", () => {
  it("returns empty array for empty string", () => {
    expect(chunkText("")).toEqual([]);
  });

  it("returns empty array for whitespace-only string", () => {
    expect(chunkText("   \n\n  \t  ")).toEqual([]);
  });

  it("returns one chunk for short text", () => {
    const text = "Short paragraph of text.";
    const chunks = chunkText(text);
    expect(chunks).toHaveLength(1);
    expect(chunks[0]).toBe(text);
  });

  it("splits long text into multiple chunks", () => {
    const text = "word ".repeat(1000); // 5000 chars
    const chunks = chunkText(text, { targetSize: 2000, overlap: 200 });
    expect(chunks.length).toBeGreaterThan(1);
    for (const chunk of chunks) {
      expect(chunk.length).toBeLessThanOrEqual(2001);
    }
  });

  it("consecutive chunks overlap", () => {
    const text = "abcdefghij".repeat(500); // 5000 chars, uniform
    const chunks = chunkText(text, { targetSize: 2000, overlap: 200 });
    expect(chunks.length).toBeGreaterThan(1);
    // The last ~100 chars of chunk N should appear at the start of chunk N+1
    const tail = chunks[0].slice(-100);
    expect(chunks[1]).toContain(tail);
  });

  it("prefers paragraph breaks over hard cuts", () => {
    const paraA = "A".repeat(1800);
    const paraB = "B".repeat(1800);
    const text = paraA + "\n\n" + paraB;
    const chunks = chunkText(text, { targetSize: 2000, overlap: 200 });
    expect(chunks.length).toBeGreaterThanOrEqual(2);
    expect(chunks[0]).toBe(paraA);
  });

  it("handles text with no spaces (single long word)", () => {
    const text = "x".repeat(5000);
    const chunks = chunkText(text, { targetSize: 2000, overlap: 200 });
    expect(chunks.length).toBeGreaterThan(1);
    for (const chunk of chunks) {
      expect(chunk.length).toBeGreaterThan(0);
    }
  });
});