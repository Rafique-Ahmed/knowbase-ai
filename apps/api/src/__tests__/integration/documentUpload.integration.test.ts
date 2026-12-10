import { describe, it, expect, beforeAll, afterAll, beforeEach } from "vitest";
import request from "supertest";
import { rm, mkdir } from "node:fs/promises";
import { randomUUID } from "node:crypto";
import { app } from "../../index.js";
import { connectTestDb, disconnectTestDb, clearTestDb } from "../helpers/testDb.js";
import { Workspace } from "../../models/Workspace.js";
import { Document } from "../../models/Document.js";
const PDF_BASE64 =
  "JVBERi0xLjQKJeLjz9MKMSAwIG9iago8PC9UeXBlL0NhdGFsb2cvUGFnZXMgMiAwIFI+PmVuZG9iagoyIDAgb2JqCjw8L1R5cGUvUGFnZXMvS2lkc1szIDAgUl0vQ291bnQgMT4+ZW5kb2JqCjMgMCBvYmoKPDwvVHlwZS9QYWdlL1BhcmVudCAyIDAgUi9NZWRpYUJveFswIDAgNjEyIDc5Ml0+PmVuZG9iagp4cmVmCjAgNAowMDAwMDAwMDAwIDY1NTM1IGYgCjAwMDAwMDAwMDkgMDAwMDAgbiAKMDAwMDAwMDA1MiAwMDAwMCBuIAowMDAwMDAwMTAxIDAwMDAwIG4gCnRyYWlsZXIKPDwvU2l6ZSA0L1Jvb3QgMSAwIFI+PgpzdGFydHhyZWYKMTc4CiUlRU9GCg==";

const pdfBuffer = () => Buffer.from(PDF_BASE64, "base64");

// Minimal JPEG header (magic bytes FF D8 FF)
const jpegBuffer = () =>
  Buffer.from([0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10, 0x4a, 0x46, 0x49, 0x46, 0x00, 0x01, 0x01, 0x00, 0x00, 0x01, 0x00, 0x01, 0x00, 0x00]);

const uniqueEmail = (tag: string) => `${tag}-${randomUUID()}@example.com`;

async function registerAgent() {
  const agent = request.agent(app);
  const email = uniqueEmail("user");
  const res = await agent
    .post("/api/auth/sign-up/email")
    .send({ email, password: "password123", name: "Test User" });
  if (res.status !== 200) throw new Error(`register failed: ${res.status} ${JSON.stringify(res.body)}`);
  return { agent, email, userId: res.body.user.id as string };
}

async function createWorkspace(agent: ReturnType<typeof request.agent>) {
  const res = await agent
    .post("/api/workspaces")
    .send({ name: "Test WS", slug: `ws-${randomUUID().slice(0, 8)}` });
  if (res.status !== 201) throw new Error(`workspace create failed: ${res.status} ${JSON.stringify(res.body)}`);
  return res.body.data.id as string;
}

async function createKb(agent: ReturnType<typeof request.agent>, workspaceId: string) {
  const res = await agent
    .post(`/api/workspaces/${workspaceId}/knowledge-bases`)
    .send({ name: "Test KB", slug: `kb-${randomUUID().slice(0, 8)}` });
  if (res.status !== 201) throw new Error(`kb create failed: ${res.status} ${JSON.stringify(res.body)}`);
  return res.body.data.id as string;
}

beforeAll(async () => {
  const dir = process.env.UPLOAD_DIR ?? "./uploads";
  await rm(dir, { recursive: true, force: true }).catch(() => {});
  await mkdir(dir, { recursive: true });
  await connectTestDb();
});

afterAll(async () => {
  await disconnectTestDb();
  const dir = process.env.UPLOAD_DIR ?? "./uploads";
  await rm(dir, { recursive: true, force: true }).catch(() => {});
});

beforeEach(async () => {
  await clearTestDb();
});

describe("document upload", () => {
  it("1. owner uploads a valid PDF → 201 queued", async () => {
    const { agent } = await registerAgent();
    const wsId = await createWorkspace(agent);
    const kbId = await createKb(agent, wsId);

    const res = await agent
      .post(`/api/workspaces/${wsId}/knowledge-bases/${kbId}/documents`)
      .attach("file", pdfBuffer(), { filename: "test.pdf", contentType: "application/pdf" });

    expect(res.status).toBe(201);
    expect(res.body.data.id).toBeDefined();
    expect(res.body.data.status).toBe("queued");
    expect(res.body.data.mime).toBe("application/pdf");
    expect(res.body.data.originalName).toBe("test.pdf");
    expect(res.body.data.safeName).not.toBe("test.pdf");
  });

  it("2. plain member uploads → 201", async () => {
    const { agent: ownerAgent } = await registerAgent();
    const wsId = await createWorkspace(ownerAgent);
    const kbId = await createKb(ownerAgent, wsId);

    const { agent: memberAgent, userId: memberId } = await registerAgent();
    await Workspace.updateOne(
      { _id: wsId },
      { $push: { members: { userId: memberId, role: "member", joinedAt: new Date() } } }
    );

    const res = await memberAgent
      .post(`/api/workspaces/${wsId}/knowledge-bases/${kbId}/documents`)
      .attach("file", pdfBuffer(), { filename: "test.pdf", contentType: "application/pdf" });

    expect(res.status).toBe(201);
  });

  it("3. non-member uploads → 404", async () => {
    const { agent: ownerAgent } = await registerAgent();
    const wsId = await createWorkspace(ownerAgent);
    const kbId = await createKb(ownerAgent, wsId);

    const { agent: outsiderAgent } = await registerAgent();

    const res = await outsiderAgent
      .post(`/api/workspaces/${wsId}/knowledge-bases/${kbId}/documents`)
      .attach("file", pdfBuffer(), { filename: "test.pdf", contentType: "application/pdf" });

    expect(res.status).toBe(404);
  });

  it("4. JPEG disguised as PDF → 400 INVALID_FILE_TYPE", async () => {
    const { agent } = await registerAgent();
    const wsId = await createWorkspace(agent);
    const kbId = await createKb(agent, wsId);

    const res = await agent
      .post(`/api/workspaces/${wsId}/knowledge-bases/${kbId}/documents`)
      .attach("file", jpegBuffer(), { filename: "fake.pdf", contentType: "application/pdf" });

    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe("INVALID_FILE_TYPE");
  });

  it("5. oversized file (16MB) → 413 FILE_TOO_LARGE", async () => {
    const { agent } = await registerAgent();
    const wsId = await createWorkspace(agent);
    const kbId = await createKb(agent, wsId);

    const big = Buffer.alloc(16 * 1024 * 1024, 0x25);

    const res = await agent
      .post(`/api/workspaces/${wsId}/knowledge-bases/${kbId}/documents`)
      .attach("file", big, { filename: "big.pdf", contentType: "application/pdf" });

    expect(res.status).toBe(413);
    expect(res.body.error.code).toBe("FILE_TOO_LARGE");
  });

  it("6. missing file field → 400 NO_FILE", async () => {
    const { agent } = await registerAgent();
    const wsId = await createWorkspace(agent);
    const kbId = await createKb(agent, wsId);

    const res = await agent
      .post(`/api/workspaces/${wsId}/knowledge-bases/${kbId}/documents`);

    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe("NO_FILE");
  });

  it("7. path-traversal filename → safeName is UUID, originalName stripped to basename", async () => {
    const { agent } = await registerAgent();
    const wsId = await createWorkspace(agent);
    const kbId = await createKb(agent, wsId);

    const res = await agent
      .post(`/api/workspaces/${wsId}/knowledge-bases/${kbId}/documents`)
      .attach("file", pdfBuffer(), { filename: "../../etc/passwd.pdf", contentType: "application/pdf" });

    expect(res.status).toBe(201);

    // multer/busboy applies path.basename() to incoming filenames as a security
    // defense — the server never sees the traversal prefix. Assert the actual
    // (secure) behavior: only the basename reaches the handler.
    expect(res.body.data.originalName).toBe("passwd.pdf");

    // safeName is internal (not in the DTO) — verify the actual file path is safe
    const doc = await Document.findById(res.body.data.id).lean();
    expect(doc).toBeTruthy();
    expect(doc?.safeName).toMatch(/^[0-9a-f-]{36}\.pdf$/);
    expect(doc?.safeName).not.toContain("..");
    expect(doc?.safeName).not.toContain("passwd");
    expect(doc?.safeName).not.toContain("/");
  });

  it("8. list documents in KB → 200 with array", async () => {
    const { agent } = await registerAgent();
    const wsId = await createWorkspace(agent);
    const kbId = await createKb(agent, wsId);

    await agent
      .post(`/api/workspaces/${wsId}/knowledge-bases/${kbId}/documents`)
      .attach("file", pdfBuffer(), { filename: "a.pdf", contentType: "application/pdf" });
    await agent
      .post(`/api/workspaces/${wsId}/knowledge-bases/${kbId}/documents`)
      .attach("file", pdfBuffer(), { filename: "b.pdf", contentType: "application/pdf" });

    const res = await agent.get(`/api/workspaces/${wsId}/knowledge-bases/${kbId}/documents`);

    expect(res.status).toBe(200);
    expect(Array.isArray(res.body.data)).toBe(true);
    expect(res.body.data.length).toBe(2);
  });

  it("9. list documents from different workspace → 404", async () => {
    const { agent: ownerAgent } = await registerAgent();
    const wsId = await createWorkspace(ownerAgent);
    const kbId = await createKb(ownerAgent, wsId);

    const { agent: outsiderAgent } = await registerAgent();

    const res = await outsiderAgent.get(`/api/workspaces/${wsId}/knowledge-bases/${kbId}/documents`);

    expect(res.status).toBe(404);
  });

  it("10. get document by id → 200", async () => {
    const { agent } = await registerAgent();
    const wsId = await createWorkspace(agent);
    const kbId = await createKb(agent, wsId);

    const upRes = await agent
      .post(`/api/workspaces/${wsId}/knowledge-bases/${kbId}/documents`)
      .attach("file", pdfBuffer(), { filename: "get.pdf", contentType: "application/pdf" });
    const docId = upRes.body.data.id as string;

    const res = await agent.get(`/api/workspaces/${wsId}/knowledge-bases/${kbId}/documents/${docId}`);

    expect(res.status).toBe(200);
    expect(res.body.data.id).toBe(docId);
  });

  it("11. get document from different KB → 404", async () => {
    const { agent } = await registerAgent();
    const wsId = await createWorkspace(agent);
    const kb1 = await createKb(agent, wsId);
    const kb2 = await createKb(agent, wsId);

    const upRes = await agent
      .post(`/api/workspaces/${wsId}/knowledge-bases/${kb1}/documents`)
      .attach("file", pdfBuffer(), { filename: "x.pdf", contentType: "application/pdf" });
    const docId = upRes.body.data.id as string;

    const res = await agent.get(`/api/workspaces/${wsId}/knowledge-bases/${kb2}/documents/${docId}`);

    expect(res.status).toBe(404);
  });

  it("12. upload to non-existent KB → 404 KNOWLEDGE_BASE_NOT_FOUND", async () => {
    const { agent } = await registerAgent();
    const wsId = await createWorkspace(agent);
    const fakeKbId = "0123456789abcdef01234567";

    const res = await agent
      .post(`/api/workspaces/${wsId}/knowledge-bases/${fakeKbId}/documents`)
      .attach("file", pdfBuffer(), { filename: "x.pdf", contentType: "application/pdf" });

    expect(res.status).toBe(404);
    expect(res.body.error.code).toBe("KNOWLEDGE_BASE_NOT_FOUND");
  });
});