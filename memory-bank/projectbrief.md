# Project brief

- **Purpose:** KnowBase AI — a knowledge/AI web application with an Express API backend and a Next.js frontend.
- **Users:** Not yet specified (placeholder).
- **Core capabilities:** Auth foundation (Better Auth), workspaces with membership/role isolation, health check, `/api/me` session endpoint.
- **Constraints:** Monorepo (pnpm workspaces); Express API owns all data access/business logic; Next.js is UI/client only; no `cacheComponents` in Next.js config; no `proxy.ts`/`middleware.ts` yet.
- **Sources checked:** `apps/web/package.json`, `apps/api/package.json`, `apps/web/next.config.ts`, `apps/api/src/index.ts`, `.clineignore`, `.gitignore`, docs in `docs/`.