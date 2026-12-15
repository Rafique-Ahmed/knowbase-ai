import {
  describe,
  it,
  expect,
  beforeAll,
  afterAll,
  beforeEach,
  vi,
} from "vitest";
import request from "supertest";
import { randomUUID } from "node:crypto";
import { app } from "../../index.js";
import {
  connectTestDb,
  disconnectTestDb,
  clearTestDb,
} from "../helpers/testDb.js";
import { DocumentChunk } from "../../models/DocumentChunk.js";
import { Document } from "../../models/Document.js";

vi.mock("../../lib/providers/embeddingProvider.js", () => ({
  createEmbeddingProvider: () => ({
    dimensions: 3,
    embed: async (texts: string[]) =>
      texts.map((t) => {
        if (t.toLowerCase().includes("alpha")) return [1, 0, 0];
        if (t.toLowerCase().includes("beta")) return [0, 1, 0];
        return [0, 0, 1];
      }),
  }),
}));

vi.mock("../../lib/providers/llmProvider.js", () => ({
  createLlmProvider: () => ({
    answer: async (_q: string, evidence: { index: number }[]) => {
      return `The answer is [${evidence[0]?.index ?? 1}].`;
    },
  }),
}));

const uniqueEmail = (tag: string) => `${tag}-${randomUUID()}@example.com`;

async function registerAgent() {
  const agent = request.agent(app);
  const email = uniqueEmail("user");
  const res = await agent
    .post("/api/auth/sign-up/email")
    .send({ email, password: "password123", name: "Test User" });
  if (res.status !== 200) {
    throw new Error(`register failed: ${res.status} ${JSON.stringify(res.body)}`);
  }
  return { agent, userId: res.body.user.id as string };
}

async function createWorkspace(agent: ReturnType<typeof request.agent>) {
  const res = await agent
    .post("/api/workspaces")
    .send({ name: "Test WS", slug: `ws-${randomUUID().slice(0, 8)}` });
  if (res.status !== 201) throw new Error(`ws failed: ${res.status}`);
  return res.body.data.id as string;
}

async function createKb(
  agent: ReturnType<typeof request.agent>,
  workspaceId: string,
) {
  const res = await agent
    .post(`/api/workspaces/${workspaceId}/knowledge-bases`)
    .send({ name: "Test KB", slug: `kb-${randomUUID().slice(0, 8)}` });
  if (res.status !== 201) throw new Error(`kb failed: ${res.status}`);
  return res.body.data.id as string;
}

beforeAll(connectTestDb);
afterAll(disconnectTestDb);
beforeEach(clearTestDb);

describe("POST /documents/ask", () => {
  it("returns 200 with answer and citations when evidence matches", async () => {
    const { agent, userId } = await registerAgent();
    const wsId = await createWorkspace(agent);
    const kbId = await createKb(agent, wsId);

    const doc = await Document.create({
      workspaceId: wsId,
      knowledgeBaseId: kbId,
      createdBy: userId,
      originalName: "test.pdf",
      safeName: "uuid.pdf",
      mime: "application/pdf",
      sizeBytes: 100,
      status: "ready",
      chunkCount: 2,
      storageKey: "test/key",
    });

    await DocumentChunk.create([
      {
        workspaceId: wsId,
        knowledgeBaseId: kbId,
        documentId: doc.id,
        text: "alpha content",
        position: 0,
        embedding: [1, 0, 0],
      },
      {
        workspaceId: wsId,
        knowledgeBaseId: kbId,
        documentId: doc.id,
        text: "beta content",
        position: 1,
        embedding: [0, 1, 0],
      },
    ]);

    const res = await agent
      .post(`/api/workspaces/${wsId}/knowledge-bases/${kbId}/documents/ask`)
      .send({ question: "alpha" });

    expect(res.status).toBe(200);
    expect(res.body.data.answer).toContain("[1]");
    expect(res.body.data.citations.length).toBeGreaterThan(0);
    expect(res.body.data.citations[0].documentName).toBe("test.pdf");
  });

  it("returns 200 with fallback when no evidence found", async () => {
    const { agent } = await registerAgent();
    const wsId = await createWorkspace(agent);
    const kbId = await createKb(agent, wsId);

    const res = await agent
      .post(`/api/workspaces/${wsId}/knowledge-bases/${kbId}/documents/ask`)
      .send({ question: "alpha" });

    expect(res.status).toBe(200);
    expect(res.body.data.citations).toEqual([]);
    expect(res.body.data.answer).toContain("couldn't find");
  });

  it("returns 400 when question is missing", async () => {
    const { agent } = await registerAgent();
    const wsId = await createWorkspace(agent);
    const kbId = await createKb(agent, wsId);

    const res = await agent
      .post(`/api/workspaces/${wsId}/knowledge-bases/${kbId}/documents/ask`)
      .send({});

    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe("QUESTION_REQUIRED");
  });

  it("returns 404 for cross-tenant question", async () => {
    const { agent: ownerAgent } = await registerAgent();
    const wsId = await createWorkspace(ownerAgent);
    const kbId = await createKb(ownerAgent, wsId);

    const { agent: outsiderAgent } = await registerAgent();

    const res = await outsiderAgent
      .post(`/api/workspaces/${wsId}/knowledge-bases/${kbId}/documents/ask`)
      .send({ question: "test" });

    expect(res.status).toBe(404);
  });
});