import { Router } from "express";
import { createKnowledgeBaseSchema, updateKnowledgeBaseSchema } from "@knowbase/shared";
import type { KnowledgeBaseDTO } from "@knowbase/shared";
import { requireAuth } from "../../middleware/requireAuth.js";
import { requireWorkspaceMember } from "../../middleware/requireWorkspaceMember.js";
import { requireWorkspaceRole } from "../../middleware/requireWorkspaceRole.js";
import { validate } from "../../middleware/validate.js";
import type { KnowledgeBaseDoc } from "../../models/KnowledgeBase.js";
import {
  createKnowledgeBase,
  deleteKnowledgeBase,
  getKnowledgeBase,
  listKnowledgeBases,
  updateKnowledgeBase,
} from "./knowledgeBase.service.js";

export const knowledgeBaseRouter = Router({ mergeParams: true });

knowledgeBaseRouter.use(requireAuth);
knowledgeBaseRouter.use(requireWorkspaceMember);

function toDTO(doc: KnowledgeBaseDoc & { _id: unknown }): KnowledgeBaseDTO {
  return {
    // oxlint-disable-next-line no-underscore-dangle
    id: String(doc._id),
    workspaceId: String(doc.workspaceId),
    name: doc.name,
    slug: doc.slug,
    description: doc.description,
    createdAt: (doc as unknown as { createdAt: Date }).createdAt.toISOString(),
    updatedAt: (doc as unknown as { updatedAt: Date }).updatedAt.toISOString(),
  };
}

knowledgeBaseRouter.post(
  "/",
  requireWorkspaceRole(["owner", "admin"]),
  validate(createKnowledgeBaseSchema),
  async (req, res) => {
    const workspaceId = req.params.workspaceId as string;
    const { name, slug, description } = req.body as {
      name: string;
      slug: string;
      description?: string;
    };
    const kb = await createKnowledgeBase(workspaceId, { name, slug, description });
    res.status(201).json({ data: toDTO(kb as never) });
  },
);

knowledgeBaseRouter.get("/", async (req, res) => {
  const workspaceId = (req.params as { workspaceId: string }).workspaceId;
  const kbs = await listKnowledgeBases(workspaceId);
  res.json({ data: kbs.map((kb) => toDTO(kb as never)) });
});

knowledgeBaseRouter.get("/:kbId", async (req, res) => {
  const workspaceId = (req.params as unknown as { workspaceId: string }).workspaceId;
  const kb = await getKnowledgeBase(workspaceId, req.params.kbId as string);
  res.json({ data: toDTO(kb as never) });
});

knowledgeBaseRouter.patch(
  "/:kbId",
  requireWorkspaceRole(["owner", "admin"]),
  validate(updateKnowledgeBaseSchema),
  async (req, res) => {
    const workspaceId = req.params.workspaceId as string;
    const updated = await updateKnowledgeBase(workspaceId, req.params.kbId as string, req.body as { name?: string; slug?: string; description?: string });
    res.json({ data: toDTO(updated as never) });
  },
);

knowledgeBaseRouter.delete("/:kbId", requireWorkspaceRole(["owner", "admin"]), async (req, res) => {
  const workspaceId = req.params.workspaceId as string;
  await deleteKnowledgeBase(workspaceId, req.params.kbId as string);
  res.status(204).end();
});
