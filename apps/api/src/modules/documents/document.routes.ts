import { Router } from "express";
import { AppError } from "../../lib/AppError.js";
import { requireAuth } from "../../middleware/requireAuth.js";
import { requireWorkspaceMember } from "../../middleware/requireWorkspaceMember.js";
import { requireWorkspaceRole } from "../../middleware/requireWorkspaceRole.js";
import { upload } from "../../middleware/upload.js";
import { validatePdf } from "../../middleware/validatePdf.js";
import { uploadDocument, deleteDocument, listDocuments, getDocument, searchDocuments } from "./document.service.js";
import type { DocumentDoc } from "../../models/Document.js";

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
  const topK = Number.isFinite(topKRaw) ? Math.min(Math.max(Math.floor(topKRaw), 1), 20) : 5;

  if (!q) {
    throw new AppError(400, "Query parameter 'q' is required", "QUERY_REQUIRED");
  }

  const results = await searchDocuments(workspaceId, kbId, q, topK);
  res.json({ data: results });
});

documentRouter.get("/:docId", async (req: any, res: any) => {
  const doc = await getDocument(req.params.workspaceId, req.params.kbId, req.params.docId);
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