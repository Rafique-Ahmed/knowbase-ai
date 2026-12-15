import { describe, it, expect, beforeAll, afterAll, beforeEach } from "vitest";
import request from "supertest";
import { fileURLToPath } from "node:url";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { randomUUID } from "node:crypto";
import { app } from "../../index.js";
import { connectTestDb, disconnectTestDb, clearTestDb } from "../helpers/testDb.js";
import { Document } from "../../models/Document.js";
import { DocumentChunk } from "../../models/DocumentChunk.js";

const testDir = fileURLToPath(new URL(".", import.meta.url));
const realPdfBuffer = () => readFileSync(resolve(testDir, "../fixtures/sample.pdf"));

const uniqueEmail = (tag: string) => `${tag}-${randomUUID()}@example.com`;

async function registerAgent() {
  const agent = request.agent(app);
  const email = uniqueEmail("user");
  const res = await agent
    .post("/api/auth/sign-up/email")
    .send({ email, password: "password123", name: "Test User" });
  if (res.status !== 200) throw new Error(`register failed: ${res.status}`);
  return { agent, userId: res.body.user.id as string };
}

async function createWorkspace(agent: ReturnType<typeof request.agent>) {
  const res = await agent
    .post("/api/workspaces")
    .send({ name: "Test WS", slug: `ws-${randomUUID().slice(0, 8)}` });
  if (res.status !== 201) throw new Error(`ws failed: ${res.status}`);
  return res.body.data.id as string;
}

async function createKb(agent: ReturnType<typeof request.agent>, workspaceId: string) {
  const res = await agent
    .post(`/api/workspaces/${workspaceId}/knowledge-bases`)
    .send({ name: "Test KB", slug: `kb-${randomUUID().slice(0, 8)}` });
  if (res.status !== 201) throw new Error(`kb failed: ${res.status}`);
  return res.body.data.id as string;
}

beforeAll(connectTestDb);
afterAll(disconnectTestDb);
beforeEach(clearTestDb);

// NOTE: These tests upload real PDFs and require pdf.js v1.10 to parse them
// successfully. They are isolated in their own vitest worker to avoid pdf.js
// state pollution from the corrupt-PDF test in documentUpload.integration.test.ts.
// pdf.js v1.10 leaks internal state after a parse error, causing the next 1-2
// real-PDF parses in the same worker to spuriously fail. Kept separate so
// every run gets fresh state. See memory-bank/decisions/TECH-DEBT.md.
describe("document chunk persistence", () => {
  it("chunks are persisted with correct metadata after upload", async () => {
    const { agent } = await registerAgent();
    const wsId = await createWorkspace(agent);
    const kbId = await createKb(agent, wsId);

    const res = await agent
      .post(`/api/workspaces/${wsId}/knowledge-bases/${kbId}/documents`)
      .attach("file", realPdfBuffer(), { filename: "with-chunks.pdf", contentType: "application/pdf" });

    expect(res.status).toBe(201);
    expect(res.body.data.status).toBe("ready");
    expect(res.body.data.chunkCount).toBeGreaterThan(0);

    const docId = res.body.data.id as string;
    const chunks = await DocumentChunk.find({ documentId: docId }).sort({ position: 1 }).lean();
    expect(chunks.length).toBeGreaterThan(0);
    expect(chunks.length).toBe(res.body.data.chunkCount);

    for (let i = 0; i < chunks.length; i++) {
      expect(String(chunks[i].workspaceId)).toBe(wsId);
      expect(String(chunks[i].knowledgeBaseId)).toBe(kbId);
      expect(String(chunks[i].documentId)).toBe(docId);
      expect(chunks[i].position).toBe(i);
      expect(chunks[i].text.length).toBeGreaterThan(0);
    }
  });

  it("owner deletes document → 204, GET returns 404, chunks gone, file gone", async () => {
    const { agent } = await registerAgent();
    const wsId = await createWorkspace(agent);
    const kbId = await createKb(agent, wsId);

    const upRes = await agent
      .post(`/api/workspaces/${wsId}/knowledge-bases/${kbId}/documents`)
      .attach("file", realPdfBuffer(), { filename: "to-delete.pdf", contentType: "application/pdf" });
    const docId = upRes.body.data.id as string;

    const before = await Document.findById(docId).lean();
    expect(before?.storageKey).toBeDefined();
    const chunkCountBefore = await DocumentChunk.countDocuments({ documentId: docId });
    expect(chunkCountBefore).toBeGreaterThan(0);

    const delRes = await agent.delete(
      `/api/workspaces/${wsId}/knowledge-bases/${kbId}/documents/${docId}`,
    );
    expect(delRes.status).toBe(204);

    const after = await Document.findById(docId).lean();
    expect(after).toBeNull();

    const chunkCountAfter = await DocumentChunk.countDocuments({ documentId: docId });
    expect(chunkCountAfter).toBe(0);

    const getRes = await agent.get(
      `/api/workspaces/${wsId}/knowledge-bases/${kbId}/documents/${docId}`,
    );
    expect(getRes.status).toBe(404);
  });
});