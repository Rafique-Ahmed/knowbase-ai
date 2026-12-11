import { OpenAPIRegistry, OpenApiGeneratorV3 } from "@asteasolutions/zod-to-openapi";
import { z } from "zod";
import {
  createWorkspaceSchema,
  updateWorkspaceSchema,
  createKnowledgeBaseSchema,
  updateKnowledgeBaseSchema,
} from "@knowbase/shared";

// Zod 4: use .meta({ id }) instead of .openapi() to name schemas.
const CreateWorkspaceInput = createWorkspaceSchema.meta({ id: "CreateWorkspaceInput" });
const UpdateWorkspaceInput = updateWorkspaceSchema.meta({ id: "UpdateWorkspaceInput" });
const CreateKnowledgeBaseInput = createKnowledgeBaseSchema.meta({ id: "CreateKnowledgeBaseInput" });
const UpdateKnowledgeBaseInput = updateKnowledgeBaseSchema.meta({ id: "UpdateKnowledgeBaseInput" });

const workspaceIdParam = z.object({ workspaceId: z.string() });
const kbParam = z.object({ workspaceId: z.string(), kbId: z.string() });
const docKbParams = z.object({ workspaceId: z.string(), kbId: z.string(), docId: z.string() });

const ok = (description: string) => ({ description });

// Create the registry instance
const registry = new OpenAPIRegistry();

// ---- /health ----
registry.registerPath({
  method: "get",
  path: "/health",
  responses: { 200: ok("API is healthy") },
});

// ---- /api/me ----
registry.registerPath({
  method: "get",
  path: "/api/me",
  responses: { 200: ok("Current user"), 401: ok("Unauthorized") },
});

// ---- /api/workspaces ----
registry.registerPath({
  method: "post",
  path: "/api/workspaces",
  request: { body: { content: { "application/json": { schema: CreateWorkspaceInput } } } },
  responses: {
    201: ok("Workspace created"),
    400: ok("Validation error"),
    401: ok("Unauthorized"),
  },
});

registry.registerPath({
  method: "get",
  path: "/api/workspaces",
  responses: { 200: ok("List of workspaces"), 401: ok("Unauthorized") },
});

registry.registerPath({
  method: "get",
  path: "/api/workspaces/{workspaceId}",
  request: { params: workspaceIdParam },
  responses: {
    200: ok("Workspace"),
    401: ok("Unauthorized"),
    404: ok("Not found"),
  },
});

registry.registerPath({
  method: "patch",
  path: "/api/workspaces/{workspaceId}",
  request: {
    params: workspaceIdParam,
    body: { content: { "application/json": { schema: UpdateWorkspaceInput } } },
  },
  responses: {
    200: ok("Updated"),
    400: ok("Validation error"),
    401: ok("Unauthorized"),
    403: ok("Forbidden"),
    404: ok("Not found"),
  },
});

// ---- /api/workspaces/{workspaceId}/knowledge-bases ----
registry.registerPath({
  method: "post",
  path: "/api/workspaces/{workspaceId}/knowledge-bases",
  request: {
    params: workspaceIdParam,
    body: { content: { "application/json": { schema: CreateKnowledgeBaseInput } } },
  },
  responses: {
    201: ok("Knowledge base created"),
    400: ok("Validation error"),
    401: ok("Unauthorized"),
    403: ok("Forbidden"),
    404: ok("Workspace not found"),
    409: ok("Slug conflict"),
  },
});

registry.registerPath({
  method: "get",
  path: "/api/workspaces/{workspaceId}/knowledge-bases",
  request: { params: workspaceIdParam },
  responses: {
    200: ok("List of knowledge bases"),
    401: ok("Unauthorized"),
    404: ok("Workspace not found"),
  },
});

registry.registerPath({
  method: "get",
  path: "/api/workspaces/{workspaceId}/knowledge-bases/{kbId}",
  request: { params: kbParam },
  responses: {
    200: ok("Knowledge base"),
    401: ok("Unauthorized"),
    404: ok("Not found"),
  },
});

registry.registerPath({
  method: "patch",
  path: "/api/workspaces/{workspaceId}/knowledge-bases/{kbId}",
  request: {
    params: kbParam,
    body: { content: { "application/json": { schema: UpdateKnowledgeBaseInput } } },
  },
  responses: {
    200: ok("Updated"),
    400: ok("Validation error"),
    401: ok("Unauthorized"),
    403: ok("Forbidden"),
    404: ok("Not found"),
    409: ok("Slug conflict"),
  },
});

registry.registerPath({
  method: "delete",
  path: "/api/workspaces/{workspaceId}/knowledge-bases/{kbId}",
  request: { params: kbParam },
  responses: {
    204: ok("Deleted"),
    401: ok("Unauthorized"),
    403: ok("Forbidden"),
    404: ok("Not found"),
    409: ok("Knowledge base not empty"),
  },
});

// ---- /api/workspaces/{workspaceId}/knowledge-bases/{kbId}/documents ----
registry.registerPath({
  method: "post",
  path: "/api/workspaces/{workspaceId}/knowledge-bases/{kbId}/documents",
  request: {
    params: kbParam,
    body: {
      content: {
        "multipart/form-data": {
          schema: z.object({
            file: z.string().meta({ format: "binary" }),
          }),
        },
      },
    },
  },
  responses: {
    201: ok("Document created"),
    400: ok("Validation error"),
    401: ok("Unauthorized"),
    404: ok("Workspace not found"),
    413: ok("File too large"),
  },
});

registry.registerPath({
  method: "get",
  path: "/api/workspaces/{workspaceId}/knowledge-bases/{kbId}/documents",
  request: { params: kbParam },
  responses: {
    200: ok("List of documents"),
    401: ok("Unauthorized"),
    404: ok("Workspace not found"),
  },
});

registry.registerPath({
  method: "get",
  path: "/api/workspaces/{workspaceId}/knowledge-bases/{kbId}/documents/{docId}",
  request: { params: docKbParams },
  responses: {
    200: ok("Document"),
    401: ok("Unauthorized"),
    404: ok("Not found"),
  },
});

// ---- generate ----
export const openApiDocument = new OpenApiGeneratorV3([
  ...registry.definitions,
  CreateWorkspaceInput,
  UpdateWorkspaceInput,
  CreateKnowledgeBaseInput,
  UpdateKnowledgeBaseInput,
  docKbParams,
]).generateDocument({
  openapi: "3.0.0",
  info: { title: "KnowBase AI API", version: "0.1.0" },
  servers: [{ url: "http://localhost:4000", description: "Local dev" }],
});