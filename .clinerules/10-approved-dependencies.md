# KnowBase approved dependencies

- Add dependencies only from this list; ask before adding anything else.
- Existing packages absent from the list remain untouched; they do not authorize new additions.
- `react-dom` is already declared in `apps/web` but is absent from the supplied list; it remains outside this allow-list.

## Allow-list
- Frontend: `next`, `react`, `typescript`, `tailwindcss`, `motion`, `lucide-react`, `sonner`, `react-hook-form`, `zod`, `@hookform/resolvers`, `@tanstack/react-query`, `zustand`, `@tanstack/react-table`, `recharts`, `date-fns`, `react-markdown`, `remark-gfm`, `react-dropzone`, `class-variance-authority`, `clsx`, `tailwind-merge`.
- Backend: `express`, `mongoose`, `cors`, `helmet`, `express-rate-limit`, `pino`, `pino-http`, `bcryptjs`, `multer`, `file-type`, `dotenv`, `tsx`.
- API docs: `@asteasolutions/zod-to-openapi`, `swagger-ui-express`.
- AI/document processing: `@google/genai`, `pdf-parse`, `p-limit`.
- Testing/quality: `vitest`, `@testing-library/react`, `@testing-library/jest-dom`, `@testing-library/user-event`, `supertest`, `playwright`, `eslint`, `prettier`, `oxlint`, `eslint-plugin-oxlint`.

## Need -> package
- Web framework/types -> `next`, `react`, `typescript`.
- Forms/validation -> `react-hook-form`, `zod`, `@hookform/resolvers`.
- Server state -> `@tanstack/react-query`; client state -> `zustand`.
- Tables/charts/dates -> `@tanstack/react-table`, `recharts`, `date-fns`.
- Markdown -> `react-markdown`, `remark-gfm`.
- Uploads -> `react-dropzone` (UI), `multer` (API), `file-type` (validation).
- Styling -> `tailwindcss`, `class-variance-authority`, `clsx`, `tailwind-merge`.
- Toasts/icons/animation -> `sonner`, `lucide-react`, `motion`.
- API/security middleware -> `express`, `cors`, `helmet`, `express-rate-limit`.
- Database/passwords/config/TS runner -> `mongoose`, `bcryptjs`, `dotenv`, `tsx`.
- Logging -> `pino`, `pino-http`.
- OpenAPI -> `@asteasolutions/zod-to-openapi`, `swagger-ui-express`.
- AI/PDF/concurrency -> `@google/genai`, `pdf-parse`, `p-limit`.
- Tests/quality -> `vitest`, Testing Library, `supertest`, `playwright`, `eslint`, `prettier`, `oxlint`, `eslint-plugin-oxlint`.

## Practices
- Security: validate API inputs with Zod; use Helmet/rate limits and file-type checks; keep secrets server-side.
- Logging: use Pino; never log secrets, auth material, or personal data.
- Tests: use Vitest/RTL, Supertest, and Playwright as applicable; run configured scripts and report missing ones.
