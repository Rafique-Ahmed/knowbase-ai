import { cookies } from "next/headers";

export type SessionUser = {
  id: string;
  email: string;
  name: string;
};

export async function getSession(): Promise<SessionUser | null> {
  const cookieStore = await cookies();
  const cookieHeader = cookieStore
    .getAll()
    .map((c) => `${c.name}=${c.value}`)
    .join("; ");

  if (!cookieHeader) return null;

  const res = await fetch("http://localhost:4000/api/me", {
    headers: { Cookie: cookieHeader },
    cache: "no-store",
  });

  if (!res.ok) return null;
  const data = (await res.json()) as { user: SessionUser };
  return data.user ?? null;
}
