import { z } from "zod";

export const workspaceSchema = z.object({
  name: z.string().min(2).max(100),
});

export type Workspace = z.infer<typeof workspaceSchema>;

export * from "./schemas/workspace.js";
export * from "./schemas/knowledgeBase.js";
export * from "./schemas/document.js";