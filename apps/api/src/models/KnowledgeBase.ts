import { Schema, model, type InferSchemaType } from "mongoose";

const knowledgeBaseSchema = new Schema(
  {
    workspaceId: { type: Schema.Types.ObjectId, required: true, index: true },
    name: { type: String, required: true, trim: true, minlength: 2, maxlength: 80 },
    slug: { type: String, required: true, trim: true, lowercase: true, minlength: 2, maxlength: 60 },
    description: { type: String, trim: true, default: "" },
  },
  { timestamps: true },
);

knowledgeBaseSchema.index({ workspaceId: 1, slug: 1 }, { unique: true });

export type KnowledgeBaseDoc = InferSchemaType<typeof knowledgeBaseSchema>;
export const KnowledgeBase = model("KnowledgeBase", knowledgeBaseSchema);