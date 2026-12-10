# Product context

- **Problem being solved:** Knowledge/AI base application (details TBD — product scope not yet fully defined in source).
- **Primary user journeys:** Not yet specified.
- **Important product constraints:** API routes under `/api`; auth mounted at `/api/auth/*` via better-auth; workspaces at `/api/workspaces`; cross-workspace access returns 404 (never 403).
- **Verified sources:** `apps/api/src/index.ts`, `docs/cline-phase2-slice2.md`.