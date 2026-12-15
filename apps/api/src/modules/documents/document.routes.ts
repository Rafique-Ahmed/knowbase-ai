import { Router } from "express";
import { rateLimit } from "express-rate-limit";
import { AppError } from "../../lib/AppError.js";
import { requireAuth } from "../../middleware/requireAuth.js";
import { requireWorkspaceMember } from "../../middleware/requireWorkspaceMember.js";
import { requireWorkspaceRole } from "../../middleware/requireWorkspaceRole.js";
import { upload } from "../../middleware/upload.js";
import { validatePdf } from "../../middleware/validatePdf.js";
import type { DocumentDoc } from "../../models/Document.js";
import {
  uploadDocument,
  deleteDocument,
  listDocuments,
  getDocument,
  searchDocuments,
  askQuestion,
} from "./document.service.js";

function toDTO(doc: DocumentDoc & { _id: unknown }): {
  id: string;
  workspaceId: string;
  knowledgeBaseId: string;
  originalName: string;
  mime: string;
  sizeBytes: number;
  status: "queued" | "processing" | "ready" | "failed";
  errorCode?: string | null;
  chunkCount: number;
  createdAt: string;
  updatedAt: string;
} {
  return {
    // oxlint-disable-next-line no-underscore-dangle
    id: String(doc._id),
    workspaceId: String(doc.workspaceId),
    knowledgeBaseId: String(doc.knowledgeBaseId),
    originalName: doc.originalName,
    mime: doc.mime,
    sizeBytes: doc.sizeBytes,
    status: doc.status,
    errorCode: doc.errorCode,
    chunkCount: doc.chunkCount,
    createdAt: (doc as unknown as { createdAt: Date }).createdAt.toISOString(),
    updatedAt: (doc as unknown as { updatedAt: Date }).updatedAt.toISOString(),
  };
}

export const documentRouter = Router({ mergeParams: true });

documentRouter.use(requireAuth);
documentRouter.use(requireWorkspaceMember);

const askLimiter = rateLimit({
  windowMs: 60_000,
  limit: 10,
  standardHeaders: "draft-7",
  legacyHeaders: false,
  message: {
    error: {
      message: "Too many questions. Wait a minute and try again.",
      code: "RATE_LIMITED",
    },
  },
});

documentRouter.post(
  "/",
  upload.single("file"),
  validatePdf,
  async (req: any, res: any) => {
    const doc = await uploadDocument(
      req.params.workspaceId,
      req.params.kbId,
      req.session?.user?.id || "system",
      {
        buffer: req.file.buffer,
        originalname: req.file.originalname,
        size: req.file.size,
      },
    );
    res.status(201).json({ data: toDTO(doc) });
  },
);

documentRouter.get("/", async (req: any, res: any) => {
  const docs = await listDocuments(req.params.workspaceId, req.params.kbId);
  res.json({ data: docs.map(toDTO) });
});

documentRouter.get("/search", async (req: any, res: any) => {
  const workspaceId = req.params.workspaceId as string;
  const kbId = req.params.kbId as string;
  const q = String(req.query.q ?? "").trim();
  const topKRaw = Number(req.query.topK ?? 5);
  const topK = Number.isFinite(topKRaw)
    ? Math.min(Math.max(Math.floor(topKRaw), 1), 20)
    : 5;

  if (!q) {
    throw new AppError(400, "Query parameter 'q' is required", "QUERY_REQUIRED");
  }

  const results = await searchDocuments(workspaceId, kbId, q, topK);
  res.json({ data: results });
});

documentRouter.post("/ask", askLimiter, async (req: any, res: any) => {
  const workspaceId = req.params.workspaceId as string;
  const kbId = req.params.kbId as string;
  const question = String(req.body?.question ?? "").trim();

  if (!question) {
    throw new AppError(400, "Body field 'question' is required", "QUESTION_REQUIRED");
  }
  if (question.length > 1000) {
    throw new AppError(400, "Question too long (max 1000 chars)", "QUESTION_TOO_LONG");
  }

  const result = await askQuestion(workspaceId, kbId, question);
  res.json({ data: result });
});

documentRouter.get("/:docId", async (req: any, res: any) => {
  const doc = await getDocument(
    req.params.workspaceId,
    req.params.kbId,
    req.params.docId,
  );
  res.json({ data: toDTO(doc) });
});

documentRouter.delete(
  "/:docId",
  requireWorkspaceRole(["owner", "admin"]),
  async (req, res) => {
    const workspaceId = req.params.workspaceId as string;
    const kbId = req.params.kbId as string;
    const docId = req.params.docId as string;
    await deleteDocument(workspaceId, kbId, docId);
    res.status(204).end();
  },
);
