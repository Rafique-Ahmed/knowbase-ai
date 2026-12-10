import { z } from "zod";

export const documentStatusSchema = z.enum(["queued", "processing", "ready", "failed"]);

export type DocumentDTO = {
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
};