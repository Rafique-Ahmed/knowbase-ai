import { createWriteStream } from "node:fs";
import { dirname, join } from "node:path";
import { pipeline } from "node:stream";
import { promisify } from "node:util";
import { access, constants, mkdir, readFile, unlink, writeFile } from "node:fs/promises";
import type { IStorage } from "../providers/storage.js";

const streamPipeline = promisify(pipeline);

/**
 * Local disk storage implementation (development only).
 *
 * Keys are relative paths such as "<workspaceId>/<uuid>.<ext>". No
 * user-supplied path segments are ever used — the caller constructs safe
 * keys (workspaceId + server-generated UUID + detected extension).
 */
export class LocalStorage implements IStorage {
  constructor(private readonly baseDir: string = process.env.UPLOAD_DIR ?? "./uploads") {}

  private fullPath(key: string): string {
    return join(this.baseDir, key);
  }

  async put(key: string, stream: NodeJS.ReadableStream | Buffer): Promise<void> {
    const path = this.fullPath(key);
    await mkdir(dirname(path), { recursive: true });
    if (Buffer.isBuffer(stream)) {
      await writeFile(path, stream);
    } else {
      await streamPipeline(stream, createWriteStream(path));
    }
  }

  async get(key: string): Promise<Buffer | null> {
    const path = this.fullPath(key);
    try {
      return await readFile(path);
    } catch {
      return null;
    }
  }

  async delete(key: string): Promise<void> {
    const path = this.fullPath(key);
    try {
      await unlink(path);
    } catch {
      // file already gone — idempotent delete
    }
  }

  async exists(key: string): Promise<boolean> {
    const path = this.fullPath(key);
    try {
      await access(path, constants.F_OK);
      return true;
    } catch {
      return false;
    }
  }
}