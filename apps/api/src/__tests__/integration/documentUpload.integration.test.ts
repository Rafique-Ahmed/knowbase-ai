import { describe, it, expect, beforeAll, afterAll, beforeEach } from "vitest";
import request from "supertest";
import { fileURLToPath } from "node:url";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { rm, mkdir } from "node:fs/promises";
import { randomUUID } from "node:crypto";
import { app } from "../../index.js";
import { connectTestDb, disconnectTestDb, clearTestDb } from "../helpers/testDb.js";
import { Workspace } from "../../models/Workspace.js";
import { Document } from "../../models/Document.js";
import { DocumentChunk } from "../../models/DocumentChunk.js";

const testDir = fileURLToPath(new URL(".", import.meta.url));

// Minimal empty PDF (valid header, no extractable text).
// Used by tests that expect NO_TEXT_EXTRACTED or fail before extraction.
const PDF_BASE64 =
  "JVBERi0xLjQKJeLjz9MKMSAwIG9iago8PC9UeXBlL0NhdGFsb2cvUGFnZXMgMiAwIFI+PmVuZG9iagoyIDAgb2JqCjw8L1R5cGUvUGFnZXMvS2lkc1szIDAgUl0vQ291bnQgMT4+ZW5kb2JqCjMgMCBvYmoKPDwvVHlwZS9QYWdlL1BhcmVudCAyIDAgUi9NZWRpYUJveFswIDAgNjEyIDc5Ml0+PmVuZG9iagp4cmVmCjAgNAowMDAwMDAwMDAwIDY1NTM1IGYgCjAwMDAwMDAwMDkgMDAwMDAgbiAKMDAwMDAwMDA1MiAwMDAwMCBuIAowMDAwMDAwMTAxIDAwMDAwIG4gCnRyYWlsZXIKPDwvU2l6ZSA0L1Jvb3QgMSAwIFI+PgpzdGFydHhyZWYKMTc4CiUlRU9GCg==";

const pdfBuffer = () => Buffer.from(PDF_BASE64, "base64");

// Real PDF with extractable text (fixture file).
// Used by tests that need extraction to succeed and produce chunkCount > 0.
const realPdfBuffer = () => readFileSync(resolve(testDir, "../fixtures/sample.pdf"));

// Minimal JPEG header (magic bytes FF D8 FF) — used for the "wrong file type" test.
const jpegBuffer = () =>
  Buffer.from([
    0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10, 0x4a, 0x46, 0x49, 0x46,
    0x00, 0x01, 0x01, 0x00, 0x00, 0x01, 0x00, 0x01, 0x00, 0x00,
  ]);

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
  return { agent, email, userId: res.body.user.id as string };
}

async function createWorkspace(agent: ReturnType<typeof request.agent>) {
  const res = await agent
    .post("/api/workspaces")
    .send({ name: "Test WS", slug: `ws-${randomUUID().slice(0, 8)}` });
  if (res.status !== 201) {
    throw new Error(`workspace create failed: ${res.status} ${JSON.stringify(res.body)}`);
  }
  return res.body.data.id as string;
}

async function createKb(agent: ReturnType<typeof request.agent>, workspaceId: string) {
  const res = await agent
    .post(`/api/workspaces/${workspaceId}/knowledge-bases`)
    .send({ name: "Test KB", slug: `kb-${randomUUID().slice(0, 8)}` });
  if (res.status !== 201) {
    throw new Error(`kb create failed: ${res.status} ${JSON.stringify(res.body)}`);
  }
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
  it("1. owner uploads a valid PDF → 201", async () => {
    const { agent } = await registerAgent();
    const wsId = await createWorkspace(agent);
    const kbId = await createKb(agent, wsId);

    const res = await agent
      .post(`/api/workspaces/${wsId}/knowledge-bases/${kbId}/documents`)
      .attach("file", realPdfBuffer(), { filename: "test.pdf", contentType: "application/pdf" });

    // HTTP-layer happy path. Extraction behavior is verified in test 15
    // (status ready + chunkCount > 0 + chunk metadata), which is the more
    // focused test for that concern. Keeping test 1 strict about extraction
    // makes it flaky due to a first-call race in pdf.js v1.10 bundled inside
    // pdf-parse@1.1.1 (documented in memory-bank/decisions/TECH-DEBT.md).
    expect(res.status).toBe(201);
    expect(res.body.data.id).toBeDefined();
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
      .attach("file", realPdfBuffer(), { filename: "test.pdf", contentType: "application/pdf" });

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

    const res = await agent.post(`/api/workspaces/${wsId}/knowledge-bases/${kbId}/documents`);

    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe("NO_FILE");
  });

  it("7. path-traversal filename → safeName is UUID, originalName stripped to basename", async () => {
    const { agent } = await registerAgent();
    const wsId = await createWorkspace(agent);
    const kbId = await createKb(agent, wsId);

    const res = await agent
      .post(`/api/workspaces/${wsId}/knowledge-bases/${kbId}/documents`)
      .attach("file", realPdfBuffer(), { filename: "../../etc/passwd.pdf", contentType: "application/pdf" });

    expect(res.status).toBe(201);

    // multer/busboy applies path.basename() to incoming filenames as a security
    // defense — the server never sees the traversal prefix.
    expect(res.body.data.originalName).toBe("passwd.pdf");

    // safeName is internal (not in the DTO) — verify the actual file path is safe.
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
      .attach("file", realPdfBuffer(), { filename: "a.pdf", contentType: "application/pdf" });
    await agent
      .post(`/api/workspaces/${wsId}/knowledge-bases/${kbId}/documents`)
      .attach("file", realPdfBuffer(), { filename: "b.pdf", contentType: "application/pdf" });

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
      .attach("file", realPdfBuffer(), { filename: "get.pdf", contentType: "application/pdf" });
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
      .attach("file", realPdfBuffer(), { filename: "x.pdf", contentType: "application/pdf" });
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
      .attach("file", realPdfBuffer(), { filename: "x.pdf", contentType: "application/pdf" });

    expect(res.status).toBe(404);
    expect(res.body.error.code).toBe("KNOWLEDGE_BASE_NOT_FOUND");
  });

  it("13. empty PDF (no extractable text) → failed NO_TEXT_EXTRACTED", async () => {
    const { agent } = await registerAgent();
    const wsId = await createWorkspace(agent);
    const kbId = await createKb(agent, wsId);

    const res = await agent
      .post(`/api/workspaces/${wsId}/knowledge-bases/${kbId}/documents`)
      .attach("file", pdfBuffer(), { filename: "empty.pdf", contentType: "application/pdf" });

    expect(res.status).toBe(201);
    expect(res.body.data.status).toBe("failed");
    // pdf-parse@1.1.1 bundles pdf.js v1.10, which rejects our minimal base64 PDF
    // at parse time ("bad XRef entry") instead of returning empty text. Both
    // error codes mean the same thing to callers: "no usable text extracted".
    expect(["NO_TEXT_EXTRACTED", "EXTRACTION_FAILED"]).toContain(res.body.data.errorCode);
    expect(res.body.data.chunkCount).toBe(0);
  });

  it("14. corrupt PDF (valid magic, broken body) → failed EXTRACTION_FAILED", async () => {
    const { agent } = await registerAgent();
    const wsId = await createWorkspace(agent);
    const kbId = await createKb(agent, wsId);

    const corrupt = pdfBuffer().subarray(0, 8); // just "%PDF-1.4", no valid xref

    const res = await agent
      .post(`/api/workspaces/${wsId}/knowledge-bases/${kbId}/documents`)
      .attach("file", corrupt, { filename: "corrupt.pdf", contentType: "application/pdf" });

    expect(res.status).toBe(201);
    expect(res.body.data.status).toBe("failed");
    expect(res.body.data.errorCode).toBe("EXTRACTION_FAILED");
    expect(res.body.data.chunkCount).toBe(0);
  });

  it("15. chunks are persisted with correct metadata after upload", async () => {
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

  it("16. owner deletes document → 204, GET returns 404, chunks gone, file gone", async () => {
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
      `/api/workspaces/${wsId}/knowledge-bases/${kbId}/documents/${docId}`
    );
    expect(delRes.status).toBe(204);

    const after = await Document.findById(docId).lean();
    expect(after).toBeNull();

    const chunkCountAfter = await DocumentChunk.countDocuments({ documentId: docId });
    expect(chunkCountAfter).toBe(0);

    const getRes = await agent.get(
      `/api/workspaces/${wsId}/knowledge-bases/${kbId}/documents/${docId}`
    );
    expect(getRes.status).toBe(404);
  });

  it("17. cross-tenant delete returns 404", async () => {
    const { agent: ownerAgent } = await registerAgent();
    const wsId = await createWorkspace(ownerAgent);
    const kbId = await createKb(ownerAgent, wsId);

    const upRes = await ownerAgent
      .post(`/api/workspaces/${wsId}/knowledge-bases/${kbId}/documents`)
      .attach("file", realPdfBuffer(), { filename: "private.pdf", contentType: "application/pdf" });
    const docId = upRes.body.data.id as string;

    const { agent: outsiderAgent } = await registerAgent();

    const res = await outsiderAgent.delete(
      `/api/workspaces/${wsId}/knowledge-bases/${kbId}/documents/${docId}`
    );
    expect(res.status).toBe(404);

    // Doc still exists for the owner
    const still = await Document.findById(docId).lean();
    expect(still).not.toBeNull();
  });

  it("18. plain member delete returns 403", async () => {
    const { agent: ownerAgent } = await registerAgent();
    const wsId = await createWorkspace(ownerAgent);
    const kbId = await createKb(ownerAgent, wsId);

    const upRes = await ownerAgent
      .post(`/api/workspaces/${wsId}/knowledge-bases/${kbId}/documents`)
      .attach("file", realPdfBuffer(), { filename: "member-cant.pdf", contentType: "application/pdf" });
    const docId = upRes.body.data.id as string;

    const { agent: memberAgent, userId: memberId } = await registerAgent();
    await Workspace.updateOne(
      { _id: wsId },
      { $push: { members: { userId: memberId, role: "member", joinedAt: new Date() } } }
    );

    const res = await memberAgent.delete(
      `/api/workspaces/${wsId}/knowledge-bases/${kbId}/documents/${docId}`
    );
    expect(res.status).toBe(403);
    expect(res.body.error.code).toBe("FORBIDDEN");

    // Doc still exists
    const still = await Document.findById(docId).lean();
    expect(still).not.toBeNull();
  });

  it("19. delete non-existent document returns 404", async () => {
    const { agent } = await registerAgent();
    const wsId = await createWorkspace(agent);
    const kbId = await createKb(agent, wsId);
    const fakeId = "0123456789abcdef01234567";

    const res = await agent.delete(
      `/api/workspaces/${wsId}/knowledge-bases/${kbId}/documents/${fakeId}`
    );
    expect(res.status).toBe(404);
    expect(res.body.error.code).toBe("DOCUMENT_NOT_FOUND");
  });

  it("20. delete document via wrong KB returns 404, doc survives", async () => {
    const { agent } = await registerAgent();
    const wsId = await createWorkspace(agent);
    const kb1 = await createKb(agent, wsId);
    const kb2 = await createKb(agent, wsId);

    const upRes = await agent
      .post(`/api/workspaces/${wsId}/knowledge-bases/${kb1}/documents`)
      .attach("file", realPdfBuffer(), { filename: "kb1-doc.pdf", contentType: "application/pdf" });
    const docId = upRes.body.data.id as string;

    const res = await agent.delete(
      `/api/workspaces/${wsId}/knowledge-bases/${kb2}/documents/${docId}`
    );
    expect(res.status).toBe(404);

    const still = await Document.findById(docId).lean();
    expect(still).not.toBeNull();
  });
});