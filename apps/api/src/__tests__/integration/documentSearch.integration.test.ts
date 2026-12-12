import { describe, it, expect, beforeAll, afterAll, beforeEach, vi } from "vitest";
import { app } from "../../index.js";
import request from "supertest";
import { connectTestDb, disconnectTestDb, clearTestDb } from "../helpers/testDb.js";
import { Document } from "../../models/Document.js";
import { DocumentChunk } from "../../models/DocumentChunk.js";
import { randomUUID } from "node:crypto";

// Mock the embedding provider module so no real model is downloaded.
vi.mock("../../lib/providers/embeddingProvider.js", () => {
  return {
    createEmbeddingProvider: () => ({
      dimensions: 3,
      embed: async (texts: string[]) => {
        return texts.map((t) => {
          const tl = t.toLowerCase();
          if (tl.includes("alpha")) return [1, 0, 0];
          if (tl.includes("beta")) return [0, 1, 0];
          return [0, 0, 1];
        });
      },
    }),
  };
});

const uniqueEmail = (tag: string) => `${tag}-${randomUUID()}@example.com`;

async function registerAgent() {
  const agent = request.agent(app);
  const email = uniqueEmail("user");
  const res = await agent.post("/api/auth/sign-up/email").send({
    email,
    password: "password123",
    name: "Test User",
  });
  if (res.status !== 200) throw new Error(`register failed: ${res.status} ${JSON.stringify(res.body)}`);
  return { agent, email, userId: res.body.user.id as string };
}

async function createWorkspace(agent: ReturnType<typeof request.agent>) {
  const res = await agent.post("/api/workspaces").send({
    name: "Test WS",
    slug: `ws-${randomUUID().slice(0, 8)}`,
  });
  if (res.status !== 201) throw new Error(`workspace create failed: ${res.status}`);
  return res.body.data.id as string;
}

async function createKb(agent: ReturnType<typeof request.agent>, workspaceId: string) {
  const res = await agent.post(`/api/workspaces/${workspaceId}/knowledge-bases`).send({
    name: "Test KB",
    slug: `kb-${randomUUID().slice(0, 8)}`,
  });
  if (res.status !== 201) throw new Error(`kb create failed: ${res.status}`);
  return res.body.data.id as string;
}

beforeAll(async () => {
  await connectTestDb();
});

afterAll(async () => {
  await disconnectTestDb();
});

beforeEach(async () => {
  await clearTestDb();
});

describe("document search integration", () => {
  it("returns chunks matching query", async () => {
    const { agent } = await registerAgent();
    const wsId = await createWorkspace(agent);
    const kbId = await createKb(agent, wsId);

    const doc = await Document.create({
      workspaceId: wsId,
      knowledgeBaseId: kbId,
      createdBy: "test-user",
      originalName: "search-test.pdf",
      safeName: `${randomUUID()}.pdf`,
      mime: "application/pdf",
      sizeBytes: 100,
      status: "ready",
      chunkCount: 3,
      storageKey: `${wsId}/${kbId}/test.pdf`,
    });

    await DocumentChunk.create([
      { workspaceId: wsId, knowledgeBaseId: kbId, documentId: doc.id, text: "alpha doc", position: 0, embedding: [1, 0, 0] },
      { workspaceId: wsId, knowledgeBaseId: kbId, documentId: doc.id, text: "beta doc", position: 1, embedding: [0, 1, 0] },
      { workspaceId: wsId, knowledgeBaseId: kbId, documentId: doc.id, text: "other doc", position: 2, embedding: [0, 0, 1] },
    ]);

    const res = await agent.get(`/api/workspaces/${wsId}/knowledge-bases/${kbId}/documents/search?q=alpha`);
    expect(res.status).toBe(200);
    expect(res.body.data.length).toBeGreaterThan(0);
    expect(res.body.data[0].chunkId).toBeDefined();
    expect(res.body.data[0].score).toBeCloseTo(1.0, 6);
    expect(res.body.data[0].documentName).toBe("search-test.pdf");
  });

  it("respects tenant isolation → 404", async () => {
    const { agent: ownerAgent } = await registerAgent();
    const wsId = await createWorkspace(ownerAgent);
    const kbId = await createKb(ownerAgent, wsId);

    const doc = await Document.create({
      workspaceId: wsId,
      knowledgeBaseId: kbId,
      createdBy: "test-user",
      originalName: "private.pdf",
      safeName: `${randomUUID()}.pdf`,
      mime: "application/pdf",
      sizeBytes: 100,
      status: "ready",
      chunkCount: 1,
      storageKey: `${wsId}/${kbId}/private.pdf`,
    });
    await DocumentChunk.create({
      workspaceId: wsId,
      knowledgeBaseId: kbId,
      documentId: doc.id,
      text: "alpha secret",
      position: 0,
      embedding: [1, 0, 0],
    });

    const { agent: outsiderAgent } = await registerAgent();
    const res = await outsiderAgent.get(`/api/workspaces/${wsId}/knowledge-bases/${kbId}/documents/search?q=alpha`);
    expect(res.status).toBe(404);
  });

  it("returns 400 when q missing", async () => {
    const { agent } = await registerAgent();
    const wsId = await createWorkspace(agent);
    const kbId = await createKb(agent, wsId);

    const res = await agent.get(`/api/workspaces/${wsId}/knowledge-bases/${kbId}/documents/search`);
    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe("QUERY_REQUIRED");
  });

  it("topK limits results", async () => {
    const { agent } = await registerAgent();
    const wsId = await createWorkspace(agent);
    const kbId = await createKb(agent, wsId);

    const doc = await Document.create({
      workspaceId: wsId,
      knowledgeBaseId: kbId,
      createdBy: "test-user",
      originalName: "topk.pdf",
      safeName: `${randomUUID()}.pdf`,
      mime: "application/pdf",
      sizeBytes: 100,
      status: "ready",
      chunkCount: 5,
      storageKey: `${wsId}/${kbId}/topk.pdf`,
    });

    for (let i = 0; i < 5; i++) {
      // oxlint-disable-next-line no-await-in-loop — sequential chunk creation for deterministic test data
      await DocumentChunk.create({
        workspaceId: wsId,
        knowledgeBaseId: kbId,
        documentId: doc.id,
        text: `chunk ${i}`,
        position: i,
        embedding: [1, 0, 0],
      });
    }

    const res = await agent.get(`/api/workspaces/${wsId}/knowledge-bases/${kbId}/documents/search?q=alpha&topK=2`);
    expect(res.status).toBe(200);
    expect(res.body.data.length).toBe(2);
  });

  it("skips chunks without embedding", async () => {
    const { agent } = await registerAgent();
    const wsId = await createWorkspace(agent);
    const kbId = await createKb(agent, wsId);

    const doc = await Document.create({
      workspaceId: wsId,
      knowledgeBaseId: kbId,
      createdBy: "test-user",
      originalName: "no-vec.pdf",
      safeName: `${randomUUID()}.pdf`,
      mime: "application/pdf",
      sizeBytes: 100,
      status: "ready",
      chunkCount: 2,
      storageKey: `${wsId}/${kbId}/no-vec.pdf`,
    });

    await DocumentChunk.create({
      workspaceId: wsId,
      knowledgeBaseId: kbId,
      documentId: doc.id,
      text: "with vector",
      position: 0,
      embedding: [1, 0, 0],
    });
    await DocumentChunk.create({
      workspaceId: wsId,
      knowledgeBaseId: kbId,
      documentId: doc.id,
      text: "without vector",
      position: 1,
      embedding: undefined as unknown as number[],
    });

    const res = await agent.get(`/api/workspaces/${wsId}/knowledge-bases/${kbId}/documents/search?q=alpha`);
    expect(res.status).toBe(200);
    expect(res.body.data.length).toBe(1);
    expect(res.body.data[0].text).toBe("with vector");
  });

  it("empty KB returns empty array", async () => {
    const { agent } = await registerAgent();
    const wsId = await createWorkspace(agent);
    const kbId = await createKb(agent, wsId);

    const res = await agent.get(`/api/workspaces/${wsId}/knowledge-bases/${kbId}/documents/search?q=alpha`);
    expect(res.status).toBe(200);
    expect(res.body.data).toEqual([]);
  });
});