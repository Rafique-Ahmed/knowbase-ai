# Technical context

- **Languages and framework versions:** TypeScript 5.9.x, Next.js 16.x, React 19.x, Express 5, ESM (`"type": "module"`), Mongoose 9, better-auth 1.7.29, zod 4.x.
- **Runtime and platform:** Node v24.x, pnpm 12.25.1.
- **Data sources and integrations:** MongoDB (mongoose), better-auth with `@better-auth/mongo-adapter`, Google AI (`@google/genai`), file uploads (multer + file-type), PDF parsing (pdf-parse).
- **Verified development commands:** `pnpm --filter web dev` (next dev), `pnpm --filter web build` (next build), `pnpm --filter web lint` (oxlint then eslint), `pnpm --filter web typecheck` (tsc --noEmit), `pnpm --filter api dev` (tsx watch src/index.ts), `pnpm --filter api typecheck` (tsc --noEmit).
- **Build/test/lint/typecheck commands:** Web: `lint` = `oxlint . && eslint .`; `typecheck` = `tsc --noEmit`. API: `lint` = `oxlint`; `typecheck` = `tsc --noEmit`. No test script configured in `apps/web/package.json`.