import { beforeAll, afterAll, beforeEach, describe, expect, it } from "vitest";
import request from "supertest";
import { app } from "../../index.js";
import { connectTestDb, disconnectTestDb, clearTestDb } from "../helpers/testDb.js";
import { randomUUID } from "node:crypto";

describe("auth integration", () => {
  beforeAll(async () => {
    await connectTestDb();
  });

  afterAll(async () => {
    await disconnectTestDb();
  });

  beforeEach(async () => {
    await clearTestDb();
  });

  it("registers a new user via POST /api/auth/sign-up/email", async () => {
    const email = `auth-register-${randomUUID()}@example.com`;
    const password = "testpassword123";
    const name = "Test User";

    const res = await request(app)
      .post("/api/auth/sign-up/email")
      .send({ email, password, name });

    expect(res.status).toBe(200);
    expect(res.body.user).toBeDefined();
    expect(res.body.user.email).toBe(email);
  });

  it("unauthenticated GET /api/me returns 401", async () => {
    const res = await request(app).get("/api/me");
    expect(res.status).toBe(401);
    expect(res.body.error).toBe("Unauthorized");
  });

  it("authenticated GET /api/me returns user after register", async () => {
    const email = `auth-me-${randomUUID()}@example.com`;
    const password = "testpassword123";
    const name = "Test User";

    const agent = request.agent(app);

    await agent
      .post("/api/auth/sign-up/email")
      .send({ email, password, name })
      .expect(200);

    const meRes = await agent.get("/api/me").expect(200);
    expect(meRes.body.user).toBeDefined();
    expect(meRes.body.user.email).toBe(email);
  });

  it("sign-in flow works with fresh agent", async () => {
    const email = `auth-signin-${randomUUID()}@example.com`;
    const password = "testpassword123";
    const name = "Test User";

    // Register with agent A
    const agentA = request.agent(app);
    await agentA
      .post("/api/auth/sign-up/email")
      .send({ email, password, name })
      .expect(200);

    // Sign in with fresh agent B using same credentials
    const agentB = request.agent(app);
    const signInRes = await agentB
      .post("/api/auth/sign-in/email")
      .send({ email, password });

    expect(signInRes.status).toBe(200);

    const meRes = await agentB.get("/api/me").expect(200);
    expect(meRes.body.user).toBeDefined();
    expect(meRes.body.user.email).toBe(email);
  });

  it("rejects sign-in with invalid credentials", async () => {
    const email = `auth-invalid-${randomUUID()}@example.com`;
    const password = "testpassword123";
    const name = "Test User";

    // Register a user with agent A
    const agentA = request.agent(app);
    await agentA
      .post("/api/auth/sign-up/email")
      .send({ email, password, name })
      .expect(200);

    // Using fresh agent B, try to sign in with wrong password
    const agentB = request.agent(app);
    const wrongPassword = "wrongpassword";
    const signInRes = await agentB
      .post("/api/auth/sign-in/email")
      .send({ email, password: wrongPassword });

    // Assert actual status for invalid credentials
    expect(signInRes.status).toBe(401);

    // Agent B should still be unauthenticated
    const meRes = await agentB.get("/api/me");
    expect(meRes.status).toBe(401);
  });
});