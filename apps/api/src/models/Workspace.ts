import { Schema, model, type InferSchemaType } from "mongoose";

const memberSchema = new Schema(
  {
    userId: { type: String, required: true },
    role: { type: String, enum: ["owner", "admin", "member"], required: true },
    joinedAt: { type: Date, default: () => new Date() },
  },
  { _id: false },
);

const workspaceSchema = new Schema(
  {
    name: { type: String, required: true, trim: true, minlength: 2, maxlength: 80 },
    slug: { type: String, required: true, trim: true, lowercase: true, minlength: 2, maxlength: 60 },
    ownerId: { type: String, required: true },
    members: { type: [memberSchema], default: [] },
  },
  { timestamps: true },
);

workspaceSchema.index({ slug: 1 }, { unique: true });
workspaceSchema.index({ "members.userId": 1 });
workspaceSchema.index({ ownerId: 1 });

export type WorkspaceDoc = InferSchemaType<typeof workspaceSchema>;
export const Workspace = model("Workspace", workspaceSchema);