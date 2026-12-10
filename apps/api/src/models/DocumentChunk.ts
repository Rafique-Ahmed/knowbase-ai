import { Schema, model, type InferSchemaType } from "mongoose";

const documentChunkSchema = new Schema(
  {
    workspaceId: { type: Schema.Types.ObjectId, required: true, index: true },
    knowledgeBaseId: { type: Schema.Types.ObjectId, required: true, index: true },
    documentId: { type: Schema.Types.ObjectId, required: true },
    text: { type: String, required: true },
    position: { type: Number, required: true },
    page: { type: Number },
    embedding: { type: [Number] },
  },
  { timestamps: true },
);

documentChunkSchema.index({ workspaceId: 1, knowledgeBaseId: 1 });

export type DocumentChunkDoc = InferSchemaType<typeof documentChunkSchema>;
export const DocumentChunk = model("DocumentChunk", documentChunkSchema);