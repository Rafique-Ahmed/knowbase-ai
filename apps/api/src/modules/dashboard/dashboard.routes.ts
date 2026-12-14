import { Router } from "express";
import { requireAuth } from "../../middleware/requireAuth.js";
import { Workspace } from "../../models/Workspace.js";
import { KnowledgeBase } from "../../models/KnowledgeBase.js";
import { Document } from "../../models/Document.js";
import { DocumentChunk } from "../../models/DocumentChunk.js";

export const dashboardRouter = Router();
dashboardRouter.use(requireAuth);

dashboardRouter.get("/stats", async (req, res) => {
  const userId = (res.locals.user as { id: string }).id;

  const workspaces = await Workspace.find(
    { "members.userId": userId },
    { _id: 1, name: 1, slug: 1 },
  ).lean();

  const wsIds = workspaces.map((w) => w["_id"]);

  const kbs = await KnowledgeBase.find({ workspaceId: { $in: wsIds } })
    .select({ _id: 1, name: 1, slug: 1, workspaceId: 1 })
    .lean();

  const statusCounts = await Document.aggregate([
    { $match: { workspaceId: { $in: wsIds } } },
    { $group: { _id: "$status", count: { $sum: 1 }, totalBytes: { $sum: "$sizeBytes" } } },
  ]);

  const totalDocuments = statusCounts.reduce(
    (sum, s) => sum + (s.count as number),
    0,
  );
  const totalBytes = statusCounts.reduce(
    (sum, s) => sum + (s.totalBytes as number),
    0,
  );
  const byStatus = {
    ready: (statusCounts.find((s) => s["_id"] === "ready")?.count as number) ?? 0,
    queued: (statusCounts.find((s) => s["_id"] === "queued")?.count as number) ?? 0,
    failed: (statusCounts.find((s) => s["_id"] === "failed")?.count as number) ?? 0,
  };

  const chunkResult = await DocumentChunk.aggregate([
    { $match: { workspaceId: { $in: wsIds } } },
    { $count: "total" },
  ]);
  const totalChunks = (chunkResult[0]?.total as number) ?? 0;

  const recentDocuments = await Document.find({ workspaceId: { $in: wsIds } })
    .sort({ createdAt: -1 })
    .limit(10)
    .select({
      _id: 1,
      originalName: 1,
      sizeBytes: 1,
      status: 1,
      chunkCount: 1,
      createdAt: 1,
      knowledgeBaseId: 1,
      workspaceId: 1,
    })
    .lean();

  const perKbStats = await Document.aggregate([
    { $match: { workspaceId: { $in: wsIds } } },
    {
      $group: {
        _id: "$knowledgeBaseId",
        docCount: { $sum: 1 },
        chunkCount: { $sum: "$chunkCount" },
        readyCount: { $sum: { $cond: [{ $eq: ["$status", "ready"] }, 1, 0] } },
        failedCount: { $sum: { $cond: [{ $eq: ["$status", "failed"] }, 1, 0] } },
      },
    },
  ]);

  const kbMap = new Map(kbs.map((k) => [String(k["_id"]), k]));
  const wsMap = new Map(workspaces.map((w) => [String(w["_id"]), w]));

  const perKb = perKbStats.map((stat) => {
    const kb = kbMap.get(String(stat["_id"]));
    const ws = kb ? wsMap.get(String(kb.workspaceId)) : null;
    return {
      kbId: String(stat["_id"]),
      kbName: kb?.name ?? "Unknown",
      kbSlug: kb?.slug ?? "",
      workspaceId: kb ? String(kb.workspaceId) : "",
      workspaceName: ws?.name ?? "Unknown",
      docCount: stat.docCount as number,
      chunkCount: stat.chunkCount as number,
      readyCount: stat.readyCount as number,
      failedCount: stat.failedCount as number,
    };
  });

  res.json({
    data: {
      workspaceCount: workspaces.length,
      kbCount: kbs.length,
      totalDocuments,
      totalChunks,
      totalBytes,
      byStatus,
      recentDocuments: recentDocuments.map((d) => {
        const kb = kbMap.get(String(d.knowledgeBaseId));
        return {
          _id: String(d["_id"]),
          originalName: d.originalName,
          knowledgeBaseName: kb?.name ?? "Unknown",
          workspaceId: String(d.workspaceId),
          knowledgeBaseId: String(d.knowledgeBaseId),
          sizeBytes: d.sizeBytes,
          status: d.status,
          chunkCount: d.chunkCount,
          createdAt: d.createdAt,
        };
      }),
      perKb,
    },
  });
});