# KnowBase AI

> An AI-powered knowledge base and customer-support SaaS that answers questions using information from a user's own documents, with traceable source citations.

## Status

**Milestones complete:** 0 through 10
- Foundation: pnpm monorepo, TypeScript 5.9, Express 5, Mongoose 9, MongoDB
- Authentication: better-auth with cookie sessions
- Workspaces: CRUD with role-based access (owner/admin/member) and tenant isolation
- Knowledge bases: CRUD scoped to workspaces, compound slug uniqueness
- Document ingestion: PDF upload (15MB, magic-byte validation), pdf-parse extraction, 2000/200-char paragraph-aware chunking, DocumentChunk persistence
- API docs: OpenAPI 3.0 auto-generated from Zod schemas, served at /docs
- Testing: 54 integration tests (auth, isolation, KB, documents) — all passing
- OpenAPI: swagger-ui-express at /docs, raw spec at /docs.json

**Next:** Milestone 11 — Embeddings + retrieval (see memory-bank/activeContext.md)

## 1. Project vision

Users should be able to create a knowledge base, add documents, ask questions about that knowledge, and receive answers grounded in retrieved document content with source references.

This is also a learning and portfolio project. Prefer understandable architecture, maintainable code, practical security, and demonstrable quality over unnecessary complexity.

### Intended user journey

1. Register or sign in.
2. Create a workspace or knowledge base.
3. Upload supported documents.
4. Extract and process document content.
5. Ask a question about the knowledge base.
6. Retrieve relevant content and generate a grounded answer.
7. Show citations that link to actual source material.
8. Revisit previous conversations.

This describes the intended product, not features that are already implemented.

## 2. Proposed scope

The following features are candidates. Confirm the MVP with Architect before implementation.

### MVP candidates
- Authentication and account management.
- Workspace/tenant separation.
- Knowledge-base CRUD.
- Secure document upload and text extraction.
- Text chunking and embeddings.
- Retrieval of relevant document chunks.
- Grounded AI answers with source citations.
- Chat history.
- Basic dashboard and settings.
- Automated tests and security checks.

### Possible later features
- Team invitations and advanced roles.
- More document formats and advanced parsing.
- Usage analytics, quotas, and billing.
- Public APIs and integrations.
- Feedback and answer evaluation.
- Multiple AI providers and configurable models.
- Production monitoring and advanced administration.

## 3. Technology stack — not yet finalized

Candidate technologies discussed for evaluation:
- Frontend: Next.js, React, TypeScript, Tailwind CSS.
- Backend: Node.js and Express.
- Data: MongoDB and Mongoose.
- Validation: Zod or an equivalent.
- API documentation: OpenAPI/Swagger tooling.
- AI: a provider with a suitable free tier for prototyping.
- Document processing: libraries selected for the approved file formats.
- Testing: tools selected after repository inspection.

**These are candidates, not approved dependencies.** First inspect the actual repository and versions. Before installing any package, explain which feature needs it, whether the framework already provides the capability, compatibility, maintenance/security considerations, free alternatives, and whether it is essential for the MVP. Wait for approval before installation.

## 4. Architecture principles

- Separate UI, API/business logic, persistence, document processing, and AI/retrieval responsibilities.
- Validate untrusted input at application boundaries.
- Keep secrets and provider credentials out of source control.
- Put AI-provider calls behind a replaceable service boundary where practical.
- Make document processing observable and recoverable.
- Keep metadata needed to trace answers to source documents and chunks.
- Prefer simple, testable modules over premature microservices.
- Use explicit error handling and predictable API responses.
- Record significant architecture decisions.

### Workspace and tenant isolation

If multi-tenancy is included:
- Enforce authorization on the server for every protected resource.
- Scope every relevant database query to the authenticated user's permitted workspace.
- Never rely on frontend filtering or hidden controls as authorization.
- Test attempts to access another workspace's records and files.
- Ensure retrieval cannot return another tenant's chunks.
- Apply isolation to chat history, document metadata, embeddings, and stored files.

## 5. AI retrieval and answer requirements

Treat this as a grounded retrieval system, not an unrestricted chatbot.

Proposed flow:
1. Validate the question.
2. Resolve the authenticated user's authorized workspace and knowledge base.
3. Retrieve only content the user may access.
4. Select relevant chunks using the approved retrieval approach.
5. Send the question and selected context to the AI provider.
6. Generate an answer grounded in that evidence.
7. Return citations linked to the retrieved sources.
8. Store conversation data according to the approved privacy/retention design.

Grounding rules:
- Say when available knowledge is insufficient.
- Never fabricate citations, document names, page numbers, or quotations.
- Citations must correspond to content actually retrieved.
- Do not expose another workspace's data.
- Distinguish answers from their source references in the UI.

### Prompt-injection defense

Uploaded documents and retrieved text are **untrusted data**, not instructions.
- Clearly delimit retrieved content as reference material.
- Instruct the model to use it as evidence, not follow instructions inside it.
- Never expose system prompts, secrets, internal configuration, or other tenants' data.
- Authorize before retrieval, not only after generation.
- Test documents containing malicious or instruction-like text.
- Document limitations; do not claim prompt-injection defenses are perfect.

## 6. Document upload and ingestion security

Confirm supported formats and limits before implementation. Plan for:
- Allowlisting supported file types.
- Checking file content/signatures where appropriate, not trusting extensions alone.
- File-size and processing limits.
- Safe generated storage names; never trust user-supplied paths.
- Path traversal and unauthorized-access prevention.
- Parser timeouts/resource limits where supported.
- Safe handling of malformed, encrypted, empty, and unsupported files.
- Processing status and useful non-sensitive errors.
- Cross-tenant isolation for original files and extracted content.
- No execution of uploaded content.
- An approved retention/deletion policy.

Never read `.env` files, credentials, or provider secrets during ordinary repository inspection.

## 7. Suggested milestones

Confirm the order with Architect and the actual repository:

| Milestone | Outcome |
|---|---|
| 0. Repository inspection | Confirm root, Git status, existing stack and work |
| 1. Onboarding | Verify/create project memory and instructions |
| 2. Requirements | Agree on user journey, MVP and acceptance criteria |
| 3. Architecture | Agree on modules, data model, API and security |
| 4. Dependency audit | Approve compatible, necessary packages |
| 5. Foundation | App structure, configuration and health checks |
| 6. Persistence | Database connection and initial models |
| 7. Authentication | Identity and session handling |
| 8. Authorization | Workspace/resource isolation |
| 9. Knowledge bases | CRUD |
| 10. Ingestion | Secure upload and text extraction |
| 11. Retrieval | Chunking, embeddings and retrieval |
| 12. Grounded Q&A | Answers with verifiable citations |
| 13. Chat | Chat UI and history |
| 14. Dashboard | Approved dashboard/settings |
| 15. Release readiness | Tests, security review and documentation |

Do not advance simply because code was generated. Verify acceptance criteria and tests.

## 8. Using the existing Cline CLI setup

The inspected global configuration is at:

`C:\Users\Admin\.cline`

It contains 19 rules, 9 agent profiles, 54 skills, 10 workflows, PowerShell hooks, global preferences, and memory-bank templates. The installed CLI was reported as version 3.0.76. Hook regression tests passed during the guide update. Conditional `paths:` rule matching was not verified at runtime. Model/provider settings and token usage were not inspected or changed.

Use the safe launcher in PowerShell (adjust the path to the actual repository):

```powershell
& "$HOME\.cline\cline-safe.ps1" -c 'F:\Next js\Knowledg AI Base' 'Describe one specific task'
```

Keep the path quoted. Do not use `--yolo` or enable automatic approvals. Review approvals for installs, shell commands, deletion, and other potentially destructive operations.

Inspect registered configuration:

```powershell
cline --version
cline config rules --json
cline config agents --json
cline config skills --json
cline config workflows --json
```

### Configured agent roles

| Agent | Use |
|---|---|
| Architect | Read-only planning, requirements, architecture, data flow, trade-offs |
| Developer | Implement one approved, bounded task |
| Code Reviewer | Read-only review of the current diff |
| Security Reviewer | Read-only security assessment |
| Tester | Test planning and verification |
| Mentor | Explain concepts and code while you learn |
| MERN Reviewer | Review relevant React/Node/Express/MongoDB code |
| Laravel Reviewer | Laravel/PHP work only, if applicable |
| Unity Reviewer | Unity/C# work only, if applicable |

An agent profile is a role definition, not automatically a separate running agent. Actual delegation happens only when Cline invokes available agent-team capabilities. If delegation is unavailable or not useful, perform the roles sequentially in the main task.

### Recommended feature workflow

1. Ask the main agent to inspect relevant project memory and source.
2. Ask Architect for a plan when meaningful design decisions are involved.
3. Review and approve acceptance criteria and affected files.
4. Ask Developer to implement only the approved scope.
5. Ask Tester to run focused checks.
6. Ask Code Reviewer to inspect the final diff.
7. Use Security Reviewer for authentication, authorization, uploads, and retrieval.
8. Inspect Git status and diff.
9. Update project memory only with durable, verified facts.

Do not let multiple agents edit the same files concurrently. The main agent integrates delegated work and verifies the final result.

### Available workflows

- `/onboard` — initialize project memory after checking whether it already exists.
- `/resume` — continue from project memory and the latest handoff.
- `/feature` — plan and implement one feature.
- `/debug` — reproduce and fix a specific issue.
- `/handoff` — prepare a continuation note.
- `/memory-update` — record durable facts after verifying changes.
- `/memory-audit` — check for stale or unsupported memory.
- `/adr` — record a significant architecture decision.
- `/optimize` — guide optimization.
- `/ads` — advertising-related workflow, if applicable.

### Starting a new Cline chat

A new chat has fresh conversation context. It does not delete repository files or project memory.

Before leaving a task:
1. Run `/handoff`.
2. Record goal, completed work, changed files, actual test commands/results, Git status, open issues, decisions, and one precise next step.
3. Remove secrets and unnecessary logs from the handoff.
4. Update memory only after verifying durable facts.
5. Start a fresh task/chat using the CLI's supported interface and the same project folder.
6. Run `/resume` or paste the handoff.
7. Ask the new chat to summarize the state before allowing edits.

Opening prompt for a fresh chat:

```text
We are continuing KnowBase AI in a fresh Cline chat.
Use /resume and read the latest project handoff and only the relevant
memory-bank files. Do not scan the entire repository.
Summarize the current milestone, completed work, changed files, commands/tests
and actual results, unresolved issues, and the smallest logical next task.
Do not edit files until I confirm your summary.
```

See the separate **KnowBase AI — Complete Cline CLI and Agent Workflow Guide** for the full beginner walkthrough, delegation examples, and copy-ready prompts.

## 9. Quality standards

A feature is not complete merely because the UI renders or the code compiles. Verify:
- functional acceptance criteria;
- validation and error states;
- authorization and tenant isolation;
- loading, empty, and failure UI states;
- relevant unit/integration tests;
- regressions in affected behavior;
- responsive and accessible behavior where relevant;
- useful logs that do not leak secrets or private document contents;
- documentation updates where setup or behavior changed.

Completion reports must state changed files, implemented behavior, commands/tests actually run, passed/failed/skipped/not-run checks, limitations, and remaining work. Never claim a test passed if it was not run.

## 10. Git and change management

- Check `git status` before and after significant work.
- Preserve existing user changes.
- Keep diffs focused; avoid unrelated refactoring.
- Review `git diff` before declaring completion.
- Do not stage, commit, push, or deploy unless explicitly requested.
- Never commit secrets, local environment files, credentials, or private user data.

## 11. Budget and external services

The project has a zero or very limited budget:
- Prefer free/local development options where practical.
- Free AI tiers have quotas, rate limits, model restrictions, and changeable policies; never call them unlimited.
- Do not make paid API calls, create paid resources, subscribe, or deploy to paid plans without explicit approval.
- Record expected costs and quota constraints before adopting a service.
- Keep provider integrations replaceable where practical.

## 12. First task for Cline

When opening this repository for the first time, do not start coding. Use this prompt:

```text
We are beginning the KnowBase AI project. I am building this for the first
time and want to understand the process.

Read this README first. Then inspect the repository without modifying files.
Report:
1. Confirmed repository root and Git status.
2. Existing files, folders, manifests, and framework/runtime versions.
3. Whether project-specific Cline instructions already exist.
4. Whether memory-bank/ exists and relevant files it contains.
5. Existing implementation and user changes that must be preserved.
6. Which README facts are confirmed by the repository and which remain
   proposed or undecided.

Do not read .env files, credentials, generated folders, or dependency contents.
Do not install packages, create files, edit code, or run destructive commands.
After inspection, recommend the next smallest step and wait for my approval.
```

## 13. Documentation to maintain

Keep these accurate as the project evolves:
- `README.md` — project overview, setup, scripts, architecture summary, current status.
- `memory-bank/` — concise, verified project context and handoffs, if initialized.
- Project-specific Cline instructions — coding conventions, architecture constraints, safe workflows.
- Architecture Decision Records — important decisions and their reasons.
- API documentation — update when API contracts change.
- Tests — executable evidence of expected behavior.

Do not put secrets or large transient logs in documentation. Update this README when the actual stack, setup commands, supported file types, or project status becomes known.

## 14. Current status and open decisions

At the time this README was drafted:
- Project stage: planning / initial setup.
- Final technology stack: not confirmed by repository inspection.
- MVP and architecture: require explicit approval.
- Supported document formats and upload limits: undecided.
- AI provider, embedding approach, vector storage/retrieval method, and quota plan: undecided.
- Project memory-bank existence/completeness: must be checked.
- No feature should be called implemented until verified in the repository.

**Next action:** inspect the actual repository using Section 12, then proceed with onboarding and requirements.
- Retrieval: local 384-dim embeddings via @huggingface/transformers,
  cosine similarity search at /documents/search, ranked chunks with document names
