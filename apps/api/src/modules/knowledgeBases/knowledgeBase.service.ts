import { KnowledgeBase } from "../../models/KnowledgeBase.js";
import { Document } from "../../models/Document.js";
import { AppError } from "../../lib/AppError.js";

export type CreateKnowledgeBaseInput = {
  name: string;
  slug: string;
  description?: string;
};

export async function createKnowledgeBase(workspaceId: string, input: CreateKnowledgeBaseInput) {
  try {
    const kb = await KnowledgeBase.create({
      workspaceId,
      name: input.name,
      slug: input.slug,
      description: input.description ?? "",
    });
    return kb;
  } catch (err: unknown) {
    if (err && typeof err === "object" && "code" in err && (err as { code?: number }).code === 11000) {
      throw new AppError(409, "Slug already exists in this workspace", "KNOWLEDGE_BASE_SLUG_TAKEN");
    }
    throw err;
  }
}

export async function listKnowledgeBases(workspaceId: string) {
  return KnowledgeBase.find({ workspaceId }).lean().sort({ createdAt: -1 });
}

export async function getKnowledgeBase(workspaceId: string, kbId: string) {
  const kb = await KnowledgeBase.findOne({ _id: kbId, workspaceId }).lean();
  if (!kb) throw new AppError(404, "Knowledge base not found", "KNOWLEDGE_BASE_NOT_FOUND");
  return kb;
}

export async function updateKnowledgeBase(
  workspaceId: string,
  kbId: string,
  input: { name?: string; slug?: string; description?: string },
) {
  try {
    const updated = await KnowledgeBase.findOneAndUpdate(
      { _id: kbId, workspaceId },
      { $set: input },
      { new: true, runValidators: true },
    ).lean();
    if (!updated) throw new AppError(404, "Knowledge base not found", "KNOWLEDGE_BASE_NOT_FOUND");
    return updated;
  } catch (err: unknown) {
    if (err && typeof err === "object" && "code" in err && (err as { code?: number }).code === 11000) {
      throw new AppError(409, "Slug already exists in this workspace", "KNOWLEDGE_BASE_SLUG_TAKEN");
    }
    throw err;
  }
}

export async function deleteKnowledgeBase(workspaceId: string, kbId: string) {
  // check-then-delete is not atomic; acceptable for MVP, revisit later.
  // Do NOT use MongoDB transactions: local mongod is standalone (not a replica set),
  // so transactions would fail in dev/test.
  const docCount = await Document.countDocuments({ workspaceId, knowledgeBaseId: kbId });
  if (docCount > 0) {
    throw new AppError(409, "Knowledge base is not empty", "KNOWLEDGE_BASE_NOT_EMPTY");
  }
  const deleted = await KnowledgeBase.findOneAndDelete({ _id: kbId, workspaceId }).lean();
  if (!deleted) throw new AppError(404, "Knowledge base not found", "KNOWLEDGE_BASE_NOT_FOUND");
}
