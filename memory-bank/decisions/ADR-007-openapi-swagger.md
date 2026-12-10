# ADR-007: OpenAPI / Swagger wiring

## Context

The team needed a browsable API reference documentation surface. Zod 4 is already used for runtime validation in `packages/shared`. The packages `@asteasolutions/zod-to-openapi` (v8.5.0) and `swagger-ui-express` were pre-installed but unmounted — no OpenAPI spec was being generated or served.

## Decisions

- **OpenAPI specification version**: `3.0.0` — chosen for `swagger-ui-express` compatibility (it supports both 3.0.0 and 3.1.0, but 3.0.0 was the safer baseline).
- **Library**: `@asteasolutions/zod-to-openapi` v8.5.0.
- **Zod 4 integration**: Use `.meta({ id: 'Name' })` on Zod 4 schemas. Do NOT use `extendZodWithOpenApi()` — that path has a type incompatibility with Zod 4 (issue tracking #340). The schemas are the same Zod schemas already defined in `packages/shared` — this is the single source of truth; no duplication of type definitions.
- **Registry**: `const registry = new OpenAPIRegistry()` — the class is instantiated directly, not imported as a named export.
- **Components population**: Pass the 4 `.meta({ id })`-enhanced Zod schemas directly to the `OpenApiGeneratorV3` constructor array alongside `registry.definitions`:
  ```ts
  const generator = new OpenApiGeneratorV3([
    createWorkspaceInput,
    updateWorkspaceInput,
    createKnowledgeBaseInput,
    updateKnowledgeBaseInput,
    ...registry.definitions,
  ]);
  ```
  `registerPath` alone does not extract named components from inline schemas — the schemas must be in the generator's definitions array for the component names to appear in `components.schemas`.
- **Route registration**: Manual per-endpoint in `apps/api/src/lib/openapi.ts`. When adding a new route, register it there (both the route handler and the OpenAPI registration). This is the known cost of manual registration; revisit if endpoint count exceeds ~30 or drift becomes a maintenance issue.
- **Mount paths**: `/docs` (swagger-ui-express UI), `/docs.json` (raw OpenAPI spec). The `/api/auth/*splat` endpoints are NOT documented — better-auth owns that surface.
- **Generator class**: `OpenApiGeneratorV3` — later versions may add `OpenApiGeneratorV31` (for OpenAPI 3.1) or `OpenApiGeneratorV32` (for OpenAPI 3.2). Skip until needed.

## Consequences

- Upgrading to OpenAPI 3.1 later is a one-line change (`OpenApiGeneratorV31`).
- Adding a new endpoint requires two edits: the route file and `openapi.ts`. This is the known cost of manual registration.
- The generator class was `OpenApiGeneratorV3` — later versions may add `OpenApiGeneratorV32` (OpenAPI 3.2). Skip until needed.
- The `/docs.json` endpoint serves valid JSON; `/docs` renders the Swagger UI. Both return 200 on healthy deployment.