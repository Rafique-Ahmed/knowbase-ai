import { z } from "zod";

export const knowledgeBaseSlugSchema = z
  .string()
  .trim()
  .min(2)
  .max(60)
  .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, "lowercase letters, numbers, hyphens");

export const createKnowledgeBaseSchema = z.object({
  name: z.string().trim().min(2).max(80),
  slug: knowledgeBaseSlugSchema,
  description: z.string().trim().max(500).optional(),
});

export const updateKnowledgeBaseSchema = z.object({
  name: z.string().trim().min(2).max(80).optional(),
  slug: knowledgeBaseSlugSchema.optional(),
  description: z.string().trim().max(500).optional(),
});

export interface KnowledgeBaseDTO {
  id: string;
  workspaceId: string;
  name: string;
  slug: string;
  description?: string;
  createdAt: string;
  updatedAt: string;
}

export type CreateKnowledgeBaseInput = z.infer<typeof createKnowledgeBaseSchema>;
export type UpdateKnowledgeBaseInput = z.infer<typeof updateKnowledgeBaseSchema>;
