import { describe, expect, it } from "vitest";
import { KnowledgeBase } from "../models/KnowledgeBase.js";
import { Document } from "../models/Document.js";
import { DocumentChunk } from "../models/DocumentChunk.js";
import { LocalStorage } from "../lib/storage/local.js";

describe("scaffold smoke test", () => {
  it("imports new models without side effects", () => {
    expect(KnowledgeBase).toBeDefined();
    expect(Document).toBeDefined();
    expect(DocumentChunk).toBeDefined();
  });

  it("imports LocalStorage without side effects", () => {
    const storage = new LocalStorage();
    expect(storage).toBeDefined();
    expect(typeof storage.put).toBe("function");
    expect(typeof storage.get).toBe("function");
    expect(typeof storage.delete).toBe("function");
    expect(typeof storage.exists).toBe("function");
  });
});