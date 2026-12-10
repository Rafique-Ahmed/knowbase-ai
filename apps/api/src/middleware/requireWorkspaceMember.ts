import type { Request, Response, NextFunction } from "express";
import { isValidObjectId } from "mongoose";
import { Workspace } from "../models/Workspace.js";
import { AppError } from "../lib/AppError.js";
import type { SessionUser } from "../types/session.js";

export async function requireWorkspaceMember(
  req: Request,
  res: Response,
  next: NextFunction,
) {
  const user = res.locals.user as SessionUser | undefined;
  if (!user) throw new AppError(401, "Unauthorized", "UNAUTHORIZED");

  const { workspaceId } = req.params;
  if (!workspaceId || !isValidObjectId(workspaceId)) {
    throw new AppError(404, "Workspace not found", "WORKSPACE_NOT_FOUND");
  }

  const workspace = await Workspace.findOne({
    _id: workspaceId,
    "members.userId": user.id,
  }).lean();

  // 404, not 403 — never reveal that a workspace exists to a non-member.
  if (!workspace) {
    throw new AppError(404, "Workspace not found", "WORKSPACE_NOT_FOUND");
  }

  const membership = workspace.members.find((m) => m.userId === user.id);
  res.locals.workspace = workspace;
  res.locals.workspaceRole = membership?.role ?? "member";
  next();
}