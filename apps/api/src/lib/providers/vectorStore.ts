/**
 * Vector store abstraction.
 *
 * Keep this interface ONLY in apps/api — do NOT export from packages/shared.
 *
 * Development path (STEP-2 condition 3): Google Gemini embeddings via
 * @google/genai + MongoDB Atlas M0 free-tier Vector Search (dev/testing
 * queries only). Self-hosted mongot and app-side cosine are alternatives;
 * the interface keeps the choice reversible.
 */
export interface IVectorStoreChunk {
  id: string;
  workspaceId: string;
  knowledgeBaseId: string;
  documentId: string;
  text: string;
  embedding: number[];
  position: number;
  page?: number;
}

export interface IVectorStoreQueryOpts {
  workspaceId: string;
  knowledgeBaseId: string;
  topK?: number;
}

export interface IVectorStoreResult {
  id: string;
  documentId: string;
  text: string;
  score: number;
  page?: number;
}

export interface IVectorStore {
  upsert(chunks: IVectorStoreChunk[]): Promise<void>;
  query(vector: number[], opts: IVectorStoreQueryOpts): Promise<IVectorStoreResult[]>;
  deleteByDocument(documentId: string): Promise<void>;
}

export type VectorStoreName = "atlas-m0" | "self-hosted" | "app-side" | "none";