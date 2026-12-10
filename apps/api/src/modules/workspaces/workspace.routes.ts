import { Router } from "express";
import { createWorkspaceSchema, updateWorkspaceSchema } from "@knowbase/shared";
import type { WorkspaceDTO } from "@knowbase/shared";
import { Workspace } from "../../models/Workspace.js";
import { requireAuth } from "../../middleware/requireAuth.js";
import { requireWorkspaceMember } from "../../middleware/requireWorkspaceMember.js";
import { validate } from "../../middleware/validate.js";
import { AppError } from "../../lib/AppError.js";
import type { SessionUser } from "../../types/session.js";
import type { WorkspaceDoc } from "../../models/Workspace.js";

export const workspaceRouter = Router();
workspaceRouter.use(requireAuth);

function toDTO(doc: WorkspaceDoc & { _id: unknown }, role: "owner" | "admin" | "member"): WorkspaceDTO {
  return {
    // Mongoose exposes the primary key as `_id`; the lint rule flags the underscore.
    // oxlint-disable-next-line no-underscore-dangle
    id: String(doc._id),
    name: doc.name,
    slug: doc.slug,
    ownerId: doc.ownerId,
    role,
    createdAt: (doc as unknown as { createdAt: Date }).createdAt.toISOString(),
  };
}

workspaceRouter.post("/", validate(createWorkspaceSchema), async (req, res) => {
  const user = res.locals.user as SessionUser;
  const { name, slug } = req.body as { name: string; slug: string };
  const workspace = await Workspace.create({
    name, slug, ownerId: user.id,
    members: [{ userId: user.id, role: "owner" }],
  });
  res.status(201).json({ data: toDTO(workspace.toObject() as never, "owner") });
});

workspaceRouter.get("/", async (_req, res) => {
  const user = res.locals.user as SessionUser;
  const workspaces = await Workspace.find({ "members.userId": user.id }).lean();
  const data = workspaces.map((w) => {
    const m = w.members.find((x) => x.userId === user.id);
    return toDTO(w as never, m?.role ?? "member");
  });
  res.json({ data });
});

workspaceRouter.get("/:workspaceId", requireWorkspaceMember, (_req, res) => {
  res.json({ data: toDTO(res.locals.workspace as never, res.locals.workspaceRole) });
});

workspaceRouter.patch("/:workspaceId", requireWorkspaceMember, validate(updateWorkspaceSchema), async (req, res) => {
  const role = res.locals.workspaceRole as string;
  if (role !== "owner" && role !== "admin") {
    throw new AppError(403, "Insufficient permissions", "FORBIDDEN");
  }
  const updated = await Workspace.findByIdAndUpdate(
    req.params.workspaceId,
    { $set: req.body },
    { new: true, runValidators: true },
  ).lean();
  if (!updated) throw new AppError(404, "Workspace not found", "WORKSPACE_NOT_FOUND");
  res.json({ data: toDTO(updated as never, role as "owner" | "admin" | "member") });
});