import type { Request, Response, NextFunction } from "express";
import multer from "multer";
import { ZodError } from "zod";
import { AppError } from "../lib/AppError.js";
import { env } from "../config/env.js";

// Must have exactly 4 arguments for Express to treat it as an error handler.
export function errorHandler(
  err: unknown,
  _req: Request,
  res: Response,
  _next: NextFunction,
) {
  if (err instanceof multer.MulterError) {
    if (err.code === "LIMIT_FILE_SIZE") {
      res.status(413).json({
        error: { message: "File too large", code: "FILE_TOO_LARGE" },
      });
      return;
    }
    res.status(400).json({
      error: { message: err.message, code: `MULTER_${err.code}` },
    });
    return;
  }

  if (err instanceof ZodError) {
    res.status(400).json({
      error: { message: "Validation failed", code: "VALIDATION_ERROR", issues: err.issues },
    });
    return;
  }

  if (err instanceof AppError) {
    res.status(err.statusCode).json({
      error: { message: err.message, code: err.code ?? "APP_ERROR" },
    });
    return;
  }

  // Mongoose duplicate key (E11000) — most likely the unique workspace slug
  if (typeof err === "object" && err !== null && (err as { code?: number }).code === 11000) {
    res.status(409).json({
      error: { message: "Resource already exists", code: "DUPLICATE_KEY" },
    });
    return;
  }

  if (env.NODE_ENV !== "production") {
    console.error(err);
  }

  res.status(500).json({ error: { message: "Internal server error", code: "INTERNAL" } });
}