import { KnowledgeBase } from "../../models/KnowledgeBase.js";
import { Document } from "../../models/Document.js";
import { DocumentChunk } from "../../models/DocumentChunk.js";
import { AppError } from "../../lib/AppError.js";
import { LocalStorage } from "../../lib/storage/local.js";
import { logger } from "../../lib/logger.js";
import { extractPdfText } from "./extract.js";
import { chunkText } from "./chunk.js";
import { embedChunkTexts } from "./embed.js";
import { rankBySimilarity, type RetrievalCandidate } from "./retrieval.js";
import { createEmbeddingProvider } from "../../lib/providers/embeddingProvider.js";
import { createLlmProvider } from "../../lib/providers/llmProvider.js";
import { answerQuestion } from "./answer.js";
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

  let doc;
  try {
    doc = await Document.create({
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
  } catch (createErr) {
    try {
      await storage.delete(key);
    } catch (cleanupErr) {
      logger.warn({ err: cleanupErr, key }, "storage cleanup failed after db error");
    }
    throw createErr;
  }

  try {
    const extraction = await extractPdfText(file.buffer);
    const text = extraction.text.trim();

    if (text.length === 0) {
      await Document.updateOne(
        { _id: doc.id },
        { $set: { status: "failed", errorCode: "NO_TEXT_EXTRACTED" } }
      );
      return (await Document.findById(doc.id).lean())!;
    }

    const chunks = chunkText(text);
    if (chunks.length === 0) {
      await Document.updateOne(
        { _id: doc.id },
        { $set: { status: "failed", errorCode: "NO_TEXT_EXTRACTED" } }
      );
      return (await Document.findById(doc.id).lean())!;
    }

    const chunkDocs = chunks.map((chunkTextValue, idx) => ({
      workspaceId,
      knowledgeBaseId: kbId,
      documentId: doc!.id,
      text: chunkTextValue,
      position: idx,
    }));

    await DocumentChunk.insertMany(chunkDocs);

    // Embed locally (Transformers.js). Non-fatal: if provider unavailable,
    // chunks persist without vectors and status still becomes "ready".
    const provider = createEmbeddingProvider();
    const vectors = await embedChunkTexts(chunks, provider);

    if (vectors) {
      const ops = chunkDocs.map((c, idx) => ({
        updateOne: {
          filter: { documentId: c.documentId, position: c.position },
          update: { $set: { embedding: vectors[idx] } },
        },
      }));
      await DocumentChunk.bulkWrite(ops);
    }

    await Document.updateOne(
      { _id: doc.id },
      { $set: { status: "ready", chunkCount: chunkDocs.length } }
    );

    return (await Document.findById(doc.id).lean())!;
  } catch (extractErr) {
    logger.warn({ err: extractErr, documentId: doc.id }, "extraction failed");
    try {
      await DocumentChunk.deleteMany({ documentId: doc.id });
    } catch (cleanupErr) {
      logger.warn({ err: cleanupErr, documentId: doc.id }, "chunk cleanup failed");
    }
    await Document.updateOne(
      { _id: doc.id },
      { $set: { status: "failed", errorCode: "EXTRACTION_FAILED" } }
    );
    return (await Document.findById(doc.id).lean())!;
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

export async function deleteDocument(workspaceId: string, kbId: string, docId: string) {
  const doc = await Document.findOne({
    _id: docId,
    workspaceId,
    knowledgeBaseId: kbId,
  }).lean();

  if (!doc) {
    throw new AppError(404, "Document not found", "DOCUMENT_NOT_FOUND");
  }

  // Order: delete DB records first, then storage file (best-effort).
  // DB records are the source of truth. An orphaned file on disk is a
  // recoverable storage leak; an orphaned DB record pointing at a missing
  // file breaks downstream extraction/retrieval. So: DB first, file last.
  await DocumentChunk.deleteMany({ documentId: docId });
  await Document.deleteOne({ _id: docId });

  try {
    await storage.delete(doc.storageKey);
  } catch (cleanupErr) {
    // DB state is already consistent; log the orphan and continue.
    logger.warn({ err: cleanupErr, key: doc.storageKey }, "storage delete failed after DB cleanup");
  }
}

export async function searchDocuments(
  workspaceId: string,
  kbId: string,
  query: string,
  topK: number,
) {
  const kb = await KnowledgeBase.findOne({ _id: kbId, workspaceId }).lean();
  if (!kb) {
    throw new AppError(404, "Knowledge base not found", "KNOWLEDGE_BASE_NOT_FOUND");
  }

  const provider = createEmbeddingProvider();
  if (!provider) return [];

  const [queryVec] = await provider.embed([query]);
  if (!queryVec || queryVec.length === 0) return [];

  const rawChunks = await DocumentChunk.find({
    workspaceId,
    knowledgeBaseId: kbId,
    embedding: { $exists: true, $ne: [] },
  })
    .select({ _id: 1, documentId: 1, text: 1, position: 1, page: 1, embedding: 1 })
    .lean();

  const candidates: RetrievalCandidate[] = rawChunks.map((c) => ({
    // oxlint-disable-next-line no-underscore-dangle
    chunkId: String(c._id),
    documentId: String(c.documentId),
    text: c.text,
    position: c.position,
    page: c.page ?? undefined,
    embedding: c.embedding ?? [],
  }));

  const ranked = rankBySimilarity(queryVec, candidates, topK);
  if (ranked.length === 0) return [];

  const docIds = Array.from(new Set(ranked.map((r) => r.documentId)));
  const docs = await Document.find({ _id: { $in: docIds } })
    .select({ _id: 1, originalName: 1 })
    .lean();
  const docMap = new Map(
    docs.map((d) => [// oxlint-disable-next-line no-underscore-dangle
    String(d._id), d.originalName]),
  );

  return ranked.map((r) => ({
    ...r,
    documentName: docMap.get(r.documentId) ?? "unknown",
  }));
}

export async function askQuestion(
  workspaceId: string,
  kbId: string,
  question: string,
) {
  const kb = await KnowledgeBase.findOne({ _id: kbId, workspaceId }).lean();
  if (!kb) {
    throw new AppError(404, "Knowledge base not found", "KNOWLEDGE_BASE_NOT_FOUND");
  }

  const provider = createLlmProvider();
  if (!provider) {
    throw new AppError(
      503,
      "AI answers are not available. Set GEMINI_ENABLED=true and GEMINI_API_KEY in .env",
      "LLM_UNAVAILABLE",
    );
  }

  const retrieved = await searchDocuments(workspaceId, kbId, question, 5);

  try {
    return await answerQuestion(question, retrieved, provider);
  } catch (err) {
    if (err instanceof Error && err.message === "LLM_ERROR") {
      throw new AppError(502, "AI provider error. Please try again.", "LLM_ERROR");
    }
    throw err;
  }
}