import { describe, expect, it, beforeAll, afterAll, beforeEach } from "vitest";
import { createHash } from "crypto";
import request from "supertest";
import { app } from "../../index.js";
import { connectTestDb, disconnectTestDb, clearTestDb } from "../helpers/testDb.js";
import { Workspace } from "../../models/Workspace.js";
import { Document } from "../../models/Document.js";

function uniqueEmail(prefix: string) {
  return `${prefix}-${createHash("sha256").update(String(Date.now() + Math.random())).digest("hex").slice(0, 8)}@example.com`;
}

function createUserAgent(email: string, password = "TestPass123!") {
  const agent = request.agent(app);
  return { agent, email, password };
}

async function register(agent: ReturnType<typeof request.agent>, email: string, password: string, name = "Test User") {
  const res = await agent.post("/api/auth/sign-up/email").send({ email, password, name });
  expect(res.status).toBe(200);
  return res;
}

async function createWorkspace(agent: ReturnType<typeof request.agent>, name = "Test Workspace", slug = "test-workspace") {
  const res = await agent.post("/api/workspaces").send({ name, slug });
  expect(res.status).toBe(201);
  return res.body.data.id as string;
}

async function createKB(agent: ReturnType<typeof request.agent>, workspaceId: string, body = { name: "Test KB", slug: "test-kb" }) {
  return agent.post(`/api/workspaces/${workspaceId}/knowledge-bases`).send(body);
}

describe("knowledge bases", () => {
  beforeAll(connectTestDb);
  afterAll(disconnectTestDb);
  beforeEach(clearTestDb);

  it("Owner creates KB in own workspace → 201", async () => {
    const email = uniqueEmail("kb-create");
    const { agent } = createUserAgent(email);
    await register(agent, email, "Pass123!");
    const workspaceId = await createWorkspace(agent);
    const res = await createKB(agent, workspaceId, { name: "Project KB", slug: "project-kb" });
    expect(res.status).toBe(201);
    expect(res.body.data.id).toBeDefined();
    expect(res.body.data.slug).toBe("project-kb");
    expect(res.body.data.workspaceId).toBe(workspaceId);
  });

  it("Owner lists KBs in own workspace → 200", async () => {
    const email = uniqueEmail("kb-list");
    const { agent } = createUserAgent(email);
    await register(agent, email, "Pass123!");
    const workspaceId = await createWorkspace(agent);
    await createKB(agent, workspaceId, { name: "KB One", slug: "kb-one" });
    await createKB(agent, workspaceId, { name: "KB Two", slug: "kb-two" });
    const res = await agent.get(`/api/workspaces/${workspaceId}/knowledge-bases`);
    expect(res.status).toBe(200);
    expect(Array.isArray(res.body.data)).toBe(true);
    expect(res.body.data.length).toBeGreaterThanOrEqual(2);
    expect(res.body.data.some((kb: { slug: string }) => kb.slug === "kb-one")).toBe(true);
    expect(res.body.data.some((kb: { slug: string }) => kb.slug === "kb-two")).toBe(true);
  });

  it("Owner reads own KB by id → 200", async () => {
    const email = uniqueEmail("kb-read");
    const { agent } = createUserAgent(email);
    await register(agent, email, "Pass123!");
    const workspaceId = await createWorkspace(agent);
    const createRes = await createKB(agent, workspaceId, { name: "Read KB", slug: "read-kb" });
    const kbId = createRes.body.data.id as string;
    const res = await agent.get(`/api/workspaces/${workspaceId}/knowledge-bases/${kbId}`);
    expect(res.status).toBe(200);
    expect(res.body.data.id).toBe(kbId);
  });

  it("Owner PATCHes KB name → 200", async () => {
    const email = uniqueEmail("kb-patch");
    const { agent } = createUserAgent(email);
    await register(agent, email, "Pass123!");
    const workspaceId = await createWorkspace(agent);
    const createRes = await createKB(agent, workspaceId, { name: "Old Name", slug: "old-name" });
    const kbId = createRes.body.data.id as string;
    const res = await agent.patch(`/api/workspaces/${workspaceId}/knowledge-bases/${kbId}`).send({ name: "New Name" });
    expect(res.status).toBe(200);
    expect(res.body.data.name).toBe("New Name");
  });

  it("Owner DELETEs empty KB → 204, subsequent GET returns 404", async () => {
    const email = uniqueEmail("kb-delete");
    const { agent } = createUserAgent(email);
    await register(agent, email, "Pass123!");
    const workspaceId = await createWorkspace(agent);
    const createRes = await createKB(agent, workspaceId, { name: "Temp KB", slug: "temp-kb" });
    const kbId = createRes.body.data.id as string;
    const delRes = await agent.delete(`/api/workspaces/${workspaceId}/knowledge-bases/${kbId}`);
    expect(delRes.status).toBe(204);
    const getRes = await agent.get(`/api/workspaces/${workspaceId}/knowledge-bases/${kbId}`);
    expect(getRes.status).toBe(404);
  });

  it("Duplicate slug in same workspace → 409 KNOWLEDGE_BASE_SLUG_TAKEN", async () => {
    const email = uniqueEmail("kb-dup");
    const { agent } = createUserAgent(email);
    await register(agent, email, "Pass123!");
    const workspaceId = await createWorkspace(agent);
    await createKB(agent, workspaceId, { name: "First", slug: "same-slug" });
    const res = await createKB(agent, workspaceId, { name: "Second", slug: "same-slug" });
    expect(res.status).toBe(409);
    expect(res.body.error.code).toBe("KNOWLEDGE_BASE_SLUG_TAKEN");
  });

  it("Same slug in different workspace (same owner) → 201", async () => {
    const email = uniqueEmail("kb-cross");
    const { agent } = createUserAgent(email);
    await register(agent, email, "Pass123!");
    const ws1 = await createWorkspace(agent, "Workspace One", "ws-one");
    await createKB(agent, ws1, { name: "KB A", slug: "shared-slug" });
    const ws2 = await createWorkspace(agent, "Workspace Two", "ws-two");
    const res = await createKB(agent, ws2, { name: "KB B", slug: "shared-slug" });
    expect(res.status).toBe(201);
    expect(res.body.data.slug).toBe("shared-slug");
  });

  it("User B tries to POST a KB into User A's workspace → 404", async () => {
    const emailA = uniqueEmail("kb-iso-a");
    const { agent: agentA } = createUserAgent(emailA);
    await register(agentA, emailA, "Pass123!");
    const wsA = await createWorkspace(agentA);

    const emailB = uniqueEmail("kb-iso-b");
    const { agent: agentB } = createUserAgent(emailB);
    await register(agentB, emailB, "Pass123!");

    const res = await agentB.post(`/api/workspaces/${wsA}/knowledge-bases`).send({ name: "Hack KB", slug: "hack-kb" });
    expect(res.status).toBe(404);
  });

  it("User B tries to GET User A's KB → 404", async () => {
    const emailA = uniqueEmail("kb-iso-get-a");
    const { agent: agentA } = createUserAgent(emailA);
    await register(agentA, emailA, "Pass123!");
    const wsA = await createWorkspace(agentA);
    const createRes = await createKB(agentA, wsA, { name: "Secret KB", slug: "secret-kb" });
    const kbId = createRes.body.data.id as string;

    const emailB = uniqueEmail("kb-iso-get-b");
    const { agent: agentB } = createUserAgent(emailB);
    await register(agentB, emailB, "Pass123!");

    const res = await agentB.get(`/api/workspaces/${wsA}/knowledge-bases/${kbId}`);
    expect(res.status).toBe(404);
  });

  it("Plain member tries to POST a KB → 403 FORBIDDEN", async () => {
    const email = uniqueEmail("kb-member");
    const { agent } = createUserAgent(email);
    await register(agent, email, "Pass123!");
    const meRes = await agent.get("/api/me");
    expect(meRes.status).toBe(200);
    const userId = meRes.body.user.id as string;

    const ws = await Workspace.create({
      name: "Member Workspace",
      slug: "member-workspace",
      ownerId: userId,
      members: [{ userId, role: "member" }],
    });

    // oxlint-disable-next-line no-underscore-dangle
    const res = await agent.post(`/api/workspaces/${String(ws._id)}/knowledge-bases`).send({ name: "Member KB", slug: "member-kb" });
    expect(res.status).toBe(403);
    expect(res.body.error.code).toBe("FORBIDDEN");
  });

  it("Plain member tries to DELETE a KB → 403 FORBIDDEN", async () => {
    const ownerEmail = uniqueEmail("kb-del-owner");
    const { agent: ownerAgent } = createUserAgent(ownerEmail);
    await register(ownerAgent, ownerEmail, "Pass123!");
    const wsId = await createWorkspace(ownerAgent);
    const createRes = await createKB(ownerAgent, wsId, { name: "Target KB", slug: "target-kb" });
    const kbId = createRes.body.data.id as string;

    const memberEmail = uniqueEmail("kb-del-member");
    const { agent: memberAgent } = createUserAgent(memberEmail);
    await register(memberAgent, memberEmail, "Pass123!");
    const memberMe = await memberAgent.get("/api/me");
    expect(memberMe.status).toBe(200);
    const memberId = memberMe.body.user.id as string;
    await Workspace.findByIdAndUpdate(wsId, {
      $push: { members: { userId: memberId, role: "member" } },
    }).lean();

    const res = await memberAgent.delete(`/api/workspaces/${wsId}/knowledge-bases/${kbId}`);
    expect(res.status).toBe(403);
    expect(res.body.error.code).toBe("FORBIDDEN");
  });

  it("Invalid payload (name below min length, invalid slug) → 400", async () => {
    const email = uniqueEmail("kb-invalid");
    const { agent } = createUserAgent(email);
    await register(agent, email, "Pass123!");
    const workspaceId = await createWorkspace(agent);
    const res = await agent.post(`/api/workspaces/${workspaceId}/knowledge-bases`).send({ name: "x", slug: "Invalid_Slug!" });
    expect(res.status).toBe(400);
  });

  it("Delete KB with a document present → 409 KNOWLEDGE_BASE_NOT_EMPTY", async () => {
    const email = uniqueEmail("kb-notempty");
    const { agent } = createUserAgent(email);
    await register(agent, email, "Pass123!");
    const wsId = await createWorkspace(agent);
    const createRes = await createKB(agent, wsId, { name: "Non-empty KB", slug: "non-empty-kb" });
    const kbId = createRes.body.data.id as string;

    const meRes2 = await agent.get("/api/me");
    expect(meRes2.status).toBe(200);
    const userId2 = meRes2.body.user.id as string;
    await Document.create({
      workspaceId: String(wsId),
      knowledgeBaseId: String(kbId),
      createdBy: userId2,
      originalName: "doc.pdf",
      safeName: "safe-doc.pdf",
      mime: "application/pdf",
      sizeBytes: 100,
      status: "ready",
      chunkCount: 1,
      storageKey: "test-placeholder",  // ← add this line
    });

    const res = await agent.delete(`/api/workspaces/${wsId}/knowledge-bases/${kbId}`);
    expect(res.status).toBe(409);
    expect(res.body.error.code).toBe("KNOWLEDGE_BASE_NOT_EMPTY");
  });

  it("PATCH with duplicate slug returns 409", async () => {
    const email = uniqueEmail("kb-dup-patch");
    const { agent } = createUserAgent(email);
    await register(agent, email, "Pass123!");
    const workspaceId = await createWorkspace(agent);
    await createKB(agent, workspaceId, { name: "KB One", slug: "kb-one" });
    const kb2Res = await createKB(agent, workspaceId, { name: "KB Two", slug: "kb-two" });
    const kb2Id = kb2Res.body.data.id as string;

    const res = await agent
      .patch(`/api/workspaces/${workspaceId}/knowledge-bases/${kb2Id}`)
      .send({ slug: "kb-one" });
    expect(res.status).toBe(409);
    expect(res.body.error.code).toBe("KNOWLEDGE_BASE_SLUG_TAKEN");
  });
});
