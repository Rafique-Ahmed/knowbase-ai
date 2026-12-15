import { redirect, notFound } from "next/navigation";
import Link from "next/link";
import { cookies } from "next/headers";
import { getSession } from "@/lib/auth";
import { DocumentUpload } from "./document-upload";
import { SearchBox } from "./search-box";
import { FadeIn } from "@/components/motion/fade-in";
import { Stagger } from "@/components/motion/stagger";
import { AskBox } from "./ask-box";

type WorkspaceDTO = {
  id: string;
  name: string;
  role: string;
};

type KnowledgeBaseDTO = {
  id: string;
  name: string;
  slug: string;
  description?: string;
};

type DocumentDTO = {
  id: string;
  originalName: string;
  mime: string;
  sizeBytes: number;
  status: "queued" | "processing" | "ready" | "failed";
  errorCode?: string;
  chunkCount: number;
  createdAt: string;
};

async function fetchJson<T>(
  path: string,
  cookieHeader: string,
): Promise<T | null> {
  const res = await fetch(`http://localhost:4000${path}`, {
    headers: { Cookie: cookieHeader },
    cache: "no-store",
  });
  if (!res.ok) return null;
  return (await res.json()) as T;
}

function formatBytes(n: number): string {
  if (n < 1024) return `${n} B`;
  if (n < 1024 * 1024) return `${(n / 1024).toFixed(1)} KB`;
  return `${(n / (1024 * 1024)).toFixed(1)} MB`;
}

export default async function KbDetailPage({
  params,
}: {
  params: Promise<{ id: string; kbId: string }>;
}) {
  const { id, kbId } = await params;
  const session = await getSession();
  if (!session) redirect("/login");

  const cookieStore = await cookies();
  const cookieHeader = cookieStore
    .getAll()
    .map((c) => `${c.name}=${c.value}`)
    .join("; ");

  const wsBody = await fetchJson<{ data: WorkspaceDTO }>(
    `/api/workspaces/${id}`,
    cookieHeader,
  );
  if (!wsBody) notFound();
  const ws = wsBody.data;

  const kbBody = await fetchJson<{ data: KnowledgeBaseDTO }>(
    `/api/workspaces/${id}/knowledge-bases/${kbId}`,
    cookieHeader,
  );
  if (!kbBody) notFound();
  const kb = kbBody.data;

  const docsBody = await fetchJson<{ data: DocumentDTO[] }>(
    `/api/workspaces/${id}/knowledge-bases/${kbId}/documents`,
    cookieHeader,
  );
  const docs = docsBody?.data ?? [];

  return (
    <FadeIn>
      <main className="mx-auto max-w-4xl px-4 py-12">
        <nav className="mb-6 text-sm text-gray-500">
          <Link href="/workspaces" className="hover:underline">
            Workspaces
          </Link>
          {" / "}
          <Link href={`/workspaces/${id}`} className="hover:underline">
            {ws.name}
          </Link>
          {" / "}
          <span className="text-gray-900">{kb.name}</span>
        </nav>

        <div className="mb-8">
          <h1 className="text-3xl font-semibold text-gray-900">{kb.name}</h1>
          <p className="text-sm text-gray-500">
            /{kb.slug}
            {kb.description ? ` · ${kb.description}` : ""}
          </p>
        </div>

        <section className="mb-10">
          <h2 className="mb-3 text-lg font-medium text-gray-900">Search</h2>
          <SearchBox workspaceId={id} kbId={kbId} />
        </section>
      <section className="mb-10">
        <h2 className="mb-3 text-lg font-medium text-gray-900">Ask AI</h2>
        <AskBox workspaceId={id} kbId={kbId} />
      </section>

        <section className="mb-10">
          <h2 className="mb-3 text-lg font-medium text-gray-900">
            Documents ({docs.length})
          </h2>

          {docs.length === 0 ? (
            <p className="text-gray-600">
              No documents yet. Upload a PDF below.
            </p>
          ) : (
            <Stagger>
              <ul className="mb-4 space-y-2">
                {docs.map((d) => (
                  <li
                    key={d.id}
                    className="flex items-center justify-between rounded border border-gray-200 bg-white p-4 shadow-sm"
                  >
                    <div>
                      <p className="font-medium text-gray-900">
                        {d.originalName}
                      </p>
                      <p className="text-sm text-gray-500">
                        {formatBytes(d.sizeBytes)}
                        {d.status === "ready" && ` · ${d.chunkCount} chunks`}
                        {d.status === "failed" &&
                          d.errorCode &&
                          ` · ${d.errorCode}`}
                      </p>
                    </div>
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
                  </li>
                ))}
              </ul>
            </Stagger>
          )}

          <DocumentUpload workspaceId={id} kbId={kbId} />
        </section>
      </main>
    </FadeIn>
  );
}
