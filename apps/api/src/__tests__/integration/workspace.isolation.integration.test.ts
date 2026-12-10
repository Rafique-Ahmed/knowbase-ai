import { beforeAll, afterAll, beforeEach, describe, expect, it } from "vitest";
import request from "supertest";
import { app } from "../../index.js";
import { connectTestDb, disconnectTestDb, clearTestDb } from "../helpers/testDb.js";
import { Workspace } from "../../models/Workspace.js";
import { randomUUID } from "node:crypto";

describe("workspace isolation integration", () => {
  beforeAll(async () => {
    await connectTestDb();
  });

  afterAll(async () => {
    await disconnectTestDb();
  });

  beforeEach(async () => {
    await clearTestDb();
  });

  it("User A creates workspace", async () => {
    const agentA = request.agent(app);
    const email = `ws-create-${randomUUID()}@example.com`;
    const password = "testpassword123";
    const name = "Test User";

    await agentA
      .post("/api/auth/sign-up/email")
      .send({ email, password, name })
      .expect(200);

    const createRes = await agentA
      .post("/api/workspaces")
      .send({ name: "My Workspace", slug: `my-workspace-${randomUUID()}` })
      .expect(201);

    expect(createRes.body.data).toBeDefined();
    expect(createRes.body.data.id).toBeDefined();
    expect(createRes.body.data.name).toBe("My Workspace");
  });

  it("User A lists workspaces", async () => {
    const agentA = request.agent(app);
    const email = `ws-list-${randomUUID()}@example.com`;
    const password = "testpassword123";
    const name = "Test User";

    await agentA
      .post("/api/auth/sign-up/email")
      .send({ email, password, name })
      .expect(200);

    const slug = `my-workspace-${randomUUID()}`;
    await agentA
      .post("/api/workspaces")
      .send({ name: "My Workspace", slug })
      .expect(201);

    const listRes = await agentA.get("/api/workspaces").expect(200);
    expect(Array.isArray(listRes.body.data)).toBe(true);
    expect(listRes.body.data.length).toBeGreaterThanOrEqual(1);
    const found = listRes.body.data.find((w: any) => w.slug === slug);
    expect(found).toBeDefined();
  });

  it("User A reads own workspace", async () => {
    const agentA = request.agent(app);
    const email = `ws-read-${randomUUID()}@example.com`;
    const password = "testpassword123";
    const name = "Test User";

    await agentA
      .post("/api/auth/sign-up/email")
      .send({ email, password, name })
      .expect(200);

    const slug = `my-workspace-${randomUUID()}`;
    const createRes = await agentA
      .post("/api/workspaces")
      .send({ name: "My Workspace", slug })
      .expect(201);

    const wsId = createRes.body.data.id;

    const readRes = await agentA.get(`/api/workspaces/${wsId}`).expect(200);
    expect(readRes.body.data).toBeDefined();
    expect(readRes.body.data.id).toBe(wsId);
  });

  it("User B reads User A's workspace → 404", async () => {
    const agentA = request.agent(app);
    const emailA = `ws-isolation-a-${randomUUID()}@example.com`;
    const password = "testpassword123";
    const name = "Test User";

    await agentA
      .post("/api/auth/sign-up/email")
      .send({ email: emailA, password, name })
      .expect(200);

    const slug = `shared-workspace-${randomUUID()}`;
    const createRes = await agentA
      .post("/api/workspaces")
      .send({ name: "Shared Workspace", slug })
      .expect(201);

    const wsId = createRes.body.data.id;

    const agentB = request.agent(app);
    const emailB = `ws-isolation-b-${randomUUID()}@example.com`;

    await agentB
      .post("/api/auth/sign-up/email")
      .send({ email: emailB, password, name })
      .expect(200);

    await agentB.get(`/api/workspaces/${wsId}`).expect(404);
  });

  it("User B PATCHes User A's workspace → 404", async () => {
    const agentA = request.agent(app);
    const emailA = `ws-patch-a-${randomUUID()}@example.com`;
    const password = "testpassword123";
    const name = "Test User";

    await agentA
      .post("/api/auth/sign-up/email")
      .send({ email: emailA, password, name })
      .expect(200);

    const slug = `patch-workspace-${randomUUID()}`;
    const createRes = await agentA
      .post("/api/workspaces")
      .send({ name: "Patch Workspace", slug })
      .expect(201);

    const wsId = createRes.body.data.id;

    const agentB = request.agent(app);
    const emailB = `ws-patch-b-${randomUUID()}@example.com`;

    await agentB
      .post("/api/auth/sign-up/email")
      .send({ email: emailB, password, name })
      .expect(200);

    await agentB
      .patch(`/api/workspaces/${wsId}`)
      .send({ name: "Hacked Name" })
      .expect(404);
  });

  it("User A PATCHes own workspace", async () => {
    const agentA = request.agent(app);
    const email = `ws-patch-self-${randomUUID()}@example.com`;
    const password = "testpassword123";
    const name = "Test User";

    await agentA
      .post("/api/auth/sign-up/email")
      .send({ email, password, name })
      .expect(200);

    const slug = `self-patch-${randomUUID()}`;
    const createRes = await agentA
      .post("/api/workspaces")
      .send({ name: "Original Name", slug })
      .expect(201);

    const wsId = createRes.body.data.id;

    const patchRes = await agentA
      .patch(`/api/workspaces/${wsId}`)
      .send({ name: "Updated Name" })
      .expect(200);

    expect(patchRes.body.data.name).toBe("Updated Name");
  });

  it("Plain member cannot PATCH (role: member gets 403)", async () => {
    const agentA = request.agent(app);
    const emailA = `ws-member-a-${randomUUID()}@example.com`;
    const password = "testpassword123";
    const name = "Test User";

    await agentA
      .post("/api/auth/sign-up/email")
      .send({ email: emailA, password, name })
      .expect(200);

    const meA = await agentA.get("/api/me").expect(200);
    const userIdA = meA.body.user.id;

    const agentB = request.agent(app);
    const emailB = `ws-member-b-${randomUUID()}@example.com`;

    await agentB
      .post("/api/auth/sign-up/email")
      .send({ email: emailB, password, name })
      .expect(200);

    const meB = await agentB.get("/api/me").expect(200);
    const userIdB = meB.body.user.id;

    const slug = `member-only-${randomUUID()}`;
    const workspace = await Workspace.create({
      name: "Member Only Workspace",
      slug,
      ownerId: userIdA,
      members: [
        { userId: userIdA, role: "owner", joinedAt: new Date() },
        { userId: userIdB, role: "member", joinedAt: new Date() },
      ],
    });

    const patchRes = await agentB
      .patch(`/api/workspaces/${workspace.id}`)
      .send({ name: "Member Try" });

    expect(patchRes.status).toBe(403);
    expect(patchRes.body.error.code).toBe("FORBIDDEN");
  });

  it("rejects invalid workspace payload with 400", async () => {
    const agent = request.agent(app);
    const email = `ws-invalid-${randomUUID()}@example.com`;
    const password = "testpassword123";
    const name = "Test User";

    await agent
      .post("/api/auth/sign-up/email")
      .send({ email, password, name })
      .expect(200);

    // Missing slug, name too short (< 2 chars per createWorkspaceSchema)
    const res = await agent
      .post("/api/workspaces")
      .send({ name: "x" });

    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe("VALIDATION_ERROR");
  });
});