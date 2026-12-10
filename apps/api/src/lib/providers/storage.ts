/**
 * Storage abstraction.
 *
 * Keep this interface ONLY in apps/api — do NOT export from packages/shared.
 *
 * Development uses local disk behind this interface; future object storage
 * (S3, etc.) can be swapped in without changing document business logic.
 */
export interface IStorage {
  put(key: string, stream: NodeJS.ReadableStream | Buffer): Promise<void>;
  get(key: string): Promise<Buffer | null>;
  delete(key: string): Promise<void>;
  exists(key: string): Promise<boolean>;
}