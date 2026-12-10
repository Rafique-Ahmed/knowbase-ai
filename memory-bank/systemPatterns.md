# System patterns

- **Architecture overview:** Monorepo with pnpm workspaces (`apps/*`, `packages/*`). Express API (`apps/api`) owns all data access and business logic; Next.js App Router (`apps/web/app/`) is UI/client only. Shared Zod schemas and types live in `packages/shared`.
- **Data and control flow:** HTTP request → Express middleware (helmet, cors, auth) → route handler → module controller/service → Mongoose model → MongoDB. Auth via better-auth mounted at `/api/auth/*splat`; session checked via `requireAuth` middleware.
- **Important boundaries:** Better Auth owns User/Session collections through the raw MongoDB driver (no Mongoose User/Session models). Workspace `userId` is a STRING referencing Better Auth's `user.id` (not ObjectId).
- **Verified examples in source:** `apps/api/src/index.ts` (app setup), `apps/api/src/models/Workspace.ts`, `packages/shared/src/index.ts` (workspaceSchema).