import Link from "next/link";
import { redirect } from "next/navigation";
import { cookies } from "next/headers";
import { getSession } from "@/lib/auth";
import { FadeIn } from "@/components/motion/fade-in";
import { Stagger, StaggerItem } from "@/components/motion/stagger";

type DashboardStats = {
  workspaceCount: number;
  kbCount: number;
  totalDocuments: number;
  totalChunks: number;
  totalBytes: number;
  byStatus: { ready: number; queued: number; failed: number };
  recentDocuments: Array<{
    _id: string;
    originalName: string;
    knowledgeBaseName: string;
    workspaceId: string;
    knowledgeBaseId: string;
    sizeBytes: number;
    status: string;
    chunkCount: number;
    createdAt: string;
  }>;
  perKb: Array<{
    kbId: string;
    kbName: string;
    kbSlug: string;
    workspaceId: string;
    workspaceName: string;
    docCount: number;
    chunkCount: number;
    readyCount: number;
    failedCount: number;
  }>;
};

function formatBytes(n: number): string {
  if (n < 1024) return `${n} B`;
  if (n < 1024 * 1024) return `${(n / 1024).toFixed(1)} KB`;
  if (n < 1024 * 1024 * 1024) return `${(n / (1024 * 1024)).toFixed(1)} MB`;
  return `${(n / (1024 * 1024 * 1024)).toFixed(2)} GB`;
}

export default async function DashboardPage() {
  const session = await getSession();
  if (!session) redirect("/login");

  const cookieStore = await cookies();
  const cookieHeader = cookieStore
    .getAll()
    .map((c) => `${c.name}=${c.value}`)
    .join("; ");

  const res = await fetch("http://localhost:4000/api/dashboard/stats", {
    headers: { Cookie: cookieHeader },
    cache: "no-store",
  });

  if (!res.ok) {
    return (
      <main className="mx-auto max-w-6xl px-4 py-12">
        <p className="text-red-600">Failed to load dashboard.</p>
      </main>
    );
  }

  const { data: stats } = (await res.json()) as { data: DashboardStats };

  return (
    <FadeIn>
      <main className="mx-auto max-w-6xl px-4 py-12">
        <div className="mb-8 flex items-center justify-between">
          <div>
            <h1 className="text-3xl font-semibold text-gray-900">Dashboard</h1>
            <p className="text-sm text-gray-500">{session.email}</p>
          </div>
          <Link
            href="/workspaces"
            className="text-sm text-gray-600 hover:underline"
          >
            View workspaces →
          </Link>
        </div>

        <div className="mb-8 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <KpiCard label="Workspaces" value={stats.workspaceCount} />
          <KpiCard label="Knowledge Bases" value={stats.kbCount} />
          <KpiCard label="Documents" value={stats.totalDocuments} />
          <KpiCard label="Storage Used" value={formatBytes(stats.totalBytes)} />
        </div>

        <section className="mb-8">
          <h2 className="mb-3 text-lg font-medium text-gray-900">
            Document status
          </h2>
          <div className="grid grid-cols-3 gap-4">
            <StatusCard
              label="Ready"
              value={stats.byStatus.ready}
              color="green"
            />
            <StatusCard
              label="Processing"
              value={stats.byStatus.queued}
              color="yellow"
            />
            <StatusCard
              label="Failed"
              value={stats.byStatus.failed}
              color="red"
            />
          </div>
        </section>

        <section className="mb-8">
          <div className="rounded border border-gray-200 bg-white p-4 shadow-sm">
            <p className="text-sm text-gray-500">
              Total chunks indexed across all documents
            </p>
            <p className="text-2xl font-semibold text-gray-900">
              {stats.totalChunks.toLocaleString()}
            </p>
          </div>
        </section>

        <section className="mb-8">
          <h2 className="mb-3 text-lg font-medium text-gray-900">
            Recent documents
          </h2>
          {stats.recentDocuments.length === 0 ? (
            <p className="text-gray-600">No documents uploaded yet.</p>
          ) : (
            <Stagger>
              <ul className="space-y-2">
                {stats.recentDocuments.map((d) => (
                  <StaggerItem key={d["_id"]}>
                    <li className="flex items-center justify-between rounded border border-gray-200 bg-white p-3 shadow-sm">
                      <div>
                        <p className="font-medium text-gray-900">
                          {d.originalName}
                        </p>
                        <p className="text-xs text-gray-500">
                          {d.knowledgeBaseName} · {formatBytes(d.sizeBytes)}
                        </p>
                      </div>
                      <div className="flex items-center gap-3">
                        <span
                          className={`rounded px-2 py-1 text-xs ${
                            d.status === "ready"
                              ? "bg-green-100 text-green-800"
                              : d.status === "failed"
                                ? "bg-red-100 text-red-800"
                                : "bg-yellow-100 text-yellow-800"
                          }`}
                        >
                          {d.status}
                        </span>
                        <Link
                          href={`/workspaces/${d.workspaceId}/kb/${d.knowledgeBaseId}`}
                          className="text-xs text-gray-600 hover:underline"
                        >
                          View →
                        </Link>
                      </div>
                    </li>
                  </StaggerItem>
                ))}
              </ul>
            </Stagger>
          )}
        </section>

        <section>
          <h2 className="mb-3 text-lg font-medium text-gray-900">
            Knowledge bases
          </h2>
          {stats.perKb.length === 0 ? (
            <p className="text-gray-600">No knowledge bases yet.</p>
          ) : (
            <div className="overflow-hidden rounded border border-gray-200 bg-white shadow-sm">
              <table className="w-full text-sm">
                <thead className="bg-gray-50 text-left text-xs uppercase text-gray-500">
                  <tr>
                    <th className="px-4 py-2">Knowledge Base</th>
                    <th className="px-4 py-2">Workspace</th>
                    <th className="px-4 py-2 text-right">Docs</th>
                    <th className="px-4 py-2 text-right">Chunks</th>
                    <th className="px-4 py-2 text-right">Ready</th>
                    <th className="px-4 py-2 text-right">Failed</th>
                  </tr>
                </thead>
                <tbody>
                  {stats.perKb.map((kb) => (
                    <tr
                      key={kb.kbId}
                      className="border-t border-gray-100 hover:bg-gray-50"
                    >
                      <td className="px-4 py-2">
                        <Link
                          href={`/workspaces/${kb.workspaceId}/kb/${kb.kbId}`}
                          className="font-medium text-gray-900 hover:underline"
                        >
                          {kb.kbName}
                        </Link>
                      </td>
                      <td className="px-4 py-2 text-gray-600">
                        {kb.workspaceName}
                      </td>
                      <td className="px-4 py-2 text-right font-mono">
                        {kb.docCount}
                      </td>
                      <td className="px-4 py-2 text-right font-mono">
                        {kb.chunkCount}
                      </td>
                      <td className="px-4 py-2 text-right font-mono text-green-700">
                        {kb.readyCount}
                      </td>
                      <td className="px-4 py-2 text-right font-mono text-red-700">
                        {kb.failedCount}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      </main>
    </FadeIn>
  );
}

function KpiCard({ label, value }: { label: string; value: number | string }) {
  return (
    <div className="rounded border border-gray-200 bg-white p-4 shadow-sm">
      <p className="text-sm text-gray-500">{label}</p>
      <p className="mt-1 text-2xl font-semibold text-gray-900">
        {typeof value === "number" ? value.toLocaleString() : value}
      </p>
    </div>
  );
}

function StatusCard({
  label,
  value,
  color,
}: {
  label: string;
  value: number;
  color: "green" | "yellow" | "red";
}) {
  const styles = {
    green: "bg-green-50 text-green-800 border-green-200",
    yellow: "bg-yellow-50 text-yellow-800 border-yellow-200",
    red: "bg-red-50 text-red-800 border-red-200",
  };
  return (
    <div className={`rounded border p-4 ${styles[color]}`}>
      <p className="text-xs uppercase">{label}</p>
      <p className="mt-1 text-xl font-semibold">{value}</p>
    </div>
  );
}
