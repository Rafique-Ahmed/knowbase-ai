import { fileTypeFromBuffer } from "file-type";
import { AppError } from "../lib/AppError.js";

export async function validatePdf(req: any, res: any, next: any) {
  if (!req.file) {
    throw new AppError(400, "No file uploaded", "NO_FILE");
  }

  const detected = await fileTypeFromBuffer(req.file.buffer);
  if (!detected || detected.mime !== "application/pdf") {
    throw new AppError(400, "File must be a PDF", "INVALID_FILE_TYPE");
  }

  next();
}