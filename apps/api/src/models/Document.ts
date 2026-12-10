import { Schema, model, type InferSchemaType } from "mongoose";

const documentSchema = new Schema(
  {
    workspaceId: { type: Schema.Types.ObjectId, required: true, index: true },
    knowledgeBaseId: { type: Schema.Types.ObjectId, required: true, index: true },
    createdBy: { type: String, required: true },
    originalName: { type: String, required: true, trim: true },
    safeName: { type: String, required: true, trim: true },
    mime: { type: String, required: true, trim: true },
    sizeBytes: { type: Number, required: true, min: 0 },
    status: {
      type: String,
      enum: ["queued", "processing", "ready", "failed"],
      required: true,
      default: "queued",
    },
    errorCode: { type: String, trim: true },
    chunkCount: { type: Number, required: true, default: 0 },
    storageKey: { type: String, required: true },
  },
  { timestamps: true },
);

documentSchema.index({ workspaceId: 1, knowledgeBaseId: 1 });

export type DocumentDoc = InferSchemaType<typeof documentSchema>;
export const Document = model("Document", documentSchema);