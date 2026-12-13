import Link from "next/link";
import { redirect, notFound } from "next/navigation";
import { cookies } from "next/headers";
import { getSession } from "@/lib/auth";
import { FadeIn } from "@/components/motion/fade-in";
import { Stagger, StaggerItem } from "@/components/motion/stagger";
import { KbCreateForm } from "./kb-create-form";

type WorkspaceDTO = {
  id: string;
  name: string;
  slug: string;
  role: string;
};

type KnowledgeBaseDTO = {
  id: string;
  name: string;
  slug: string;
  description?: string;
  createdAt: string;
};

async function fetchJson<T>(path: string, cookieHeader: string): Promise<T | null> {
  const res = await fetch(`http://localhost:4000${path}`, {
    headers: { Cookie: cookieHeader },
    cache: "no-store",
  });
  if (!res.ok) return null;
  return (await res.json()) as T;
}

export default async function WorkspaceDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const session = await getSession();
  if (!session) redirect("/login");

  const cookieStore = await cookies();
  const cookieHeader = cookieStore.getAll().map((c) => `${c.name}=${c.value}`).join("; ");

  const wsBody = await fetchJson<{ data: WorkspaceDTO }>(
    `/api/workspaces/${id}`,
    cookieHeader,
  );
  if (!wsBody) notFound();
  const ws = wsBody.data;

  const kbsBody = await fetchJson<{ data: KnowledgeBaseDTO[] }>(
    `/api/workspaces/${id}/knowledge-bases`,
    cookieHeader,
  );
  const kbs = kbsBody?.data ?? [];

  return (
    <FadeIn>
      <main className="mx-auto max-w-4xl px-4 py-12">
        <nav className="mb-6 text-sm text-gray-500">
          <Link href="/workspaces" className="hover:underline">
            Workspaces
          </Link>
          {" / "}
          <span className="text-gray-900">{ws.name}</span>
        </nav>

        <div className="mb-8 flex items-center justify-between">
          <div>
            <h1 className="text-3xl font-semibold text-gray-900">{ws.name}</h1>
            <p className="text-sm text-gray-500">
              /{ws.slug} · {ws.role}
            </p>
          </div>
        </div>

        <section className="mb-10">
          <h2 className="mb-3 text-lg font-medium text-gray-900">Knowledge bases</h2>

          {kbs.length === 0 ? (
            <p className="mb-4 text-gray-600">No knowledge bases yet. Create one below.</p>
          ) : (
            <Stagger>
              <ul className="mb-4 space-y-2">
                {kbs.map((kb) => (
                  <StaggerItem key={kb.id}>
                    <li className="rounded border border-gray-200 bg-white shadow-sm">
                      <Link
                        href={`/workspaces/${id}/kb/${kb.id}`}
                        className="block p-4 hover:bg-gray-50"
                      >
                        <p className="font-medium text-gray-900">{kb.name}</p>
                        <p className="text-sm text-gray-500">
                          /{kb.slug}
                          {kb.description ? ` · ${kb.description}` : ""}
                        </p>
                      </Link>
                    </li>
                  </StaggerItem>
                ))}
              </ul>
            </Stagger>
          )}

          {(ws.role === "owner" || ws.role === "admin") && (
            <KbCreateForm workspaceId={id} />
          )}
        </section>
      </main>
    </FadeIn>
  );
}
