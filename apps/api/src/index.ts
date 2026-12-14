import express from "express";
import cors from "cors";
import helmet from "helmet";
import { toNodeHandler } from "better-auth/node";
import { env } from "./config/env.js";
import { auth } from "./lib/auth.js";
import { logger } from "./lib/logger.js";
import { requireAuth } from "./middleware/requireAuth.js";
import { errorHandler } from "./middleware/errorHandler.js";
import { workspaceRouter } from "./modules/workspaces/workspace.routes.js";
import { knowledgeBaseRouter } from "./modules/knowledgeBases/knowledgeBase.routes.js";
import { documentRouter } from "./modules/documents/document.routes.js";
import { openApiDocument } from "./lib/openapi.js";
import swaggerUi from "swagger-ui-express";
import { dashboardRouter } from "./modules/dashboard/dashboard.routes.js";
const app = express();
app.use(helmet());
app.use(cors({ origin: env.FRONTEND_URL, credentials: true }));
app.all("/api/auth/*splat", toNodeHandler(auth));
app.use(express.json());

app.get("/health", (_req, res) => { res.json({ status: "ok" }); });
app.get("/api/me", requireAuth, (_req, res) => { res.json({ user: res.locals.user }); });

// More specific mount must come first so /documents matches before the KB router's :kbId routes
app.use("/api/workspaces/:workspaceId/knowledge-bases/:kbId/documents", documentRouter);
app.use("/api/workspaces/:workspaceId/knowledge-bases", knowledgeBaseRouter);
app.use("/api/workspaces", workspaceRouter);
app.use("/api/dashboard", dashboardRouter);

app.use("/docs", swaggerUi.serve, swaggerUi.setup(openApiDocument));
app.get("/docs.json", (_req, res) => res.json(openApiDocument));

app.use((_req, res) => {
  res.status(404).json({ error: { message: "Not found", code: "NOT_FOUND" } });
});
app.use(errorHandler);

export { app };

if (process.env.NODE_ENV !== "test") {
  app.listen(env.PORT, () => {
    logger.info(`API listening on http://localhost:${env.PORT}`);
  });
}