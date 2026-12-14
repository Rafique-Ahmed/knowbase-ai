import { redirect } from "next/navigation";
import { getSession } from "@/lib/auth";
import { FadeIn } from "@/components/motion/fade-in";
import { Stagger, StaggerItem } from "@/components/motion/stagger";
import Link from "next/dist/client/link";

type WorkspaceDTO = {
  id: string;
  name: string;
  slug: string;
  role: string;
  createdAt: string;
};

async function fetchWorkspaces(cookieHeader: string): Promise<WorkspaceDTO[]> {
  const res = await fetch("http://localhost:4000/api/workspaces", {
    headers: { Cookie: cookieHeader },
    cache: "no-store",
  });
  if (!res.ok) return [];
  const body = (await res.json()) as { data: WorkspaceDTO[] };
  return body.data ?? [];
}

export default async function WorkspacesPage() {
  const session = await getSession();
  if (!session) {
    redirect("/login");
  }

  const { cookies } = await import("next/headers");
  const cookieStore = await cookies();
  const cookieHeader = cookieStore
    .getAll()
    .map((c) => `${c.name}=${c.value}`)
    .join("; ");
  const workspaces = await fetchWorkspaces(cookieHeader);

  return (
    <FadeIn>
      <main className="mx-auto max-w-4xl px-4 py-12">
        <div className="mb-8 flex items-center justify-between">
          <h1 className="text-3xl font-semibold text-gray-900">
            Your workspaces
          </h1>
          <span className="text-sm text-gray-500">{session.email}</span>
        </div>
        <div className="mb-8 flex items-center justify-between">
  <h1 className="text-3xl font-semibold text-gray-900">Your workspaces</h1>
  <div className="flex items-center gap-4">
    <Link href="/dashboard" className="text-sm text-gray-600 hover:underline">
      Dashboard
    </Link>
    <span className="text-sm text-gray-500">{session.email}</span>
    <Link
      href="/workspaces/new"
      className="rounded bg-gray-900 px-4 py-2 text-sm text-white hover:bg-gray-800"
    >
      New workspace
    </Link>
  </div>
</div>

        {workspaces.length === 0 ? (
          <p className="text-gray-600">
            No workspaces yet. Creation UI is STEP 10b.
          </p>
        ) : (
          <Stagger>
            <ul className="space-y-2">
              {workspaces.map((ws) => (
                <StaggerItem key={ws.id}>
                  <li
                    key={ws.id}
                    className="rounded border border-gray-200 bg-white p-4 shadow-sm"
                  >
                    <div className="flex items-center justify-between">
                      <div>
                        <p className="font-medium text-gray-900">{ws.name}</p>
                        <p className="text-sm text-gray-500">/{ws.slug}</p>
                      </div>
                      <span className="rounded bg-gray-100 px-2 py-1 text-xs text-gray-700">
                        {ws.role}
                      </span>
                    </div>
                  </li>
                </StaggerItem>
              ))}
            </ul>
          </Stagger>
        )}
      </main>
    </FadeIn>
  );
}
