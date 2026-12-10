# ADR-006: Knowledge Base Entity

## Context
Workspaces and knowledge bases are separate entities per earlier decision. A workspace represents an organization or team and can contain multiple knowledge bases. A knowledge base belongs to a workspace and contains documents. All relevant records retain workspace ownership for authorization and tenant isolation.

## Decisions
- URL structure: nested under workspace at `/api/workspaces/:workspaceId/knowledge-bases` (CRUD: POST/GET/GET/:kbId/PATCH/DELETE).
- Role matrix: owner and admin can create/update/delete; all workspace members (including plain member) can list/read. Enforced via new `requireWorkspaceRole` middleware reading `res.locals.workspaceRole` (default "member").
- Slug uniqueness: compound unique index `{ workspaceId: 1, slug: 1 }` on KnowledgeBase. Duplicate slug within same workspace returns 409 `KNOWLEDGE_BASE_SLUG_TAKEN`. Same slug allowed in different workspaces.
- No per-KB `ownerId` field. Authorization is workspace-membership-based only.
- Refuse DELETE when documents exist: `countDocuments` on Document model with `{ workspaceId, knowledgeBaseId }`; if count > 0 returns 409 `KNOWLEDGE_BASE_NOT_EMPTY`. Revisit for cascade delete in STEP 7.
- Duplicate-slug handling on both POST (create) and PATCH (update) via catching Mongoose error code 11000, not pre-check with findOne.

## Consequences
- `requireWorkspaceRole` middleware added and reusable across modules.
- Duplicate-slug translation (error code 11000 → 409) applied in `knowledgeBase.service.ts` for both create and update paths.
- KB router mounted at `app.use("/api/workspaces/:workspaceId/knowledge-bases", knowledgeBaseRouter)` with `Router({ mergeParams: true })` and per-route `router.use(requireAuth)`, `router.use(requireWorkspaceMember)`, role guards on mutating routes.