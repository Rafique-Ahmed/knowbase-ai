import { KnowledgeBase } from "../../models/KnowledgeBase.js";
import { Document } from "../../models/Document.js";
import { AppError } from "../../lib/AppError.js";
import { LocalStorage } from "../../lib/storage/local.js";
import { logger } from "../../lib/logger.js";

const storage = new LocalStorage();

export async function uploadDocument(
  workspaceId: string,
  kbId: string,
  userId: string,
  file: { buffer: Buffer; originalname: string; size: number }
) {
  const kb = await KnowledgeBase.findOne({ _id: kbId, workspaceId }).lean();
  if (!kb) {
    throw new AppError(404, "Knowledge base not found", "KNOWLEDGE_BASE_NOT_FOUND");
  }

  const safeName = crypto.randomUUID() + ".pdf";
  const key = `${workspaceId}/${kbId}/${safeName}`;

  try {
    await storage.put(key, file.buffer);
  } catch {
    throw new AppError(500, "Storage put failed", "STORAGE_PUT_FAILED");
  }

  try {
    const doc = await Document.create({
      workspaceId,
      knowledgeBaseId: kbId,
      createdBy: userId,
      originalName: file.originalname,
      safeName,
      mime: "application/pdf",
      sizeBytes: file.size,
      status: "queued",
      chunkCount: 0,
      storageKey: key,
    });
    return doc;
  } catch (createErr) {
    try {
      await storage.delete(key);
    } catch (cleanupErr) {
      logger.warn({ err: cleanupErr, key }, "storage cleanup failed after db error");
    }
    throw createErr;
  }
}

export async function listDocuments(workspaceId: string, kbId: string) {
  const kb = await KnowledgeBase.findOne({ _id: kbId, workspaceId }).lean();
  if (!kb) {
    throw new AppError(404, "Knowledge base not found", "KNOWLEDGE_BASE_NOT_FOUND");
  }

  return Document.find({ workspaceId, knowledgeBaseId: kbId })
    .sort({ createdAt: -1 })
    .lean();
}

export async function getDocument(workspaceId: string, kbId: string, docId: string) {
  const doc = await Document.findOne({
    _id: docId,
    workspaceId,
    knowledgeBaseId: kbId,
  }).lean();

  if (!doc) {
    throw new AppError(404, "Document not found", "DOCUMENT_NOT_FOUND");
  }

  return doc;
}