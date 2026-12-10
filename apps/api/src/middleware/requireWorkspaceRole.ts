import type { Request, Response, NextFunction } from "express";
import { AppError } from "../lib/AppError.js";

export function requireWorkspaceRole(allowedRoles: ("owner" | "admin" | "member")[]) {
  return function requireWorkspaceRoleMiddleware(
    req: Request,
    res: Response,
    next: NextFunction,
  ) {
    const role = res.locals.workspaceRole as string | undefined;
    if (!role || !allowedRoles.includes(role as "owner" | "admin" | "member")) {
      throw new AppError(403, "Insufficient permissions", "FORBIDDEN");
    }
    next();
  };
}
