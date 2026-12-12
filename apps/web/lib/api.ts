export type ApiError = { error: { message: string; code: string } };

export async function apiFetch<T>(
  path: string,
  init: RequestInit = {},
): Promise<{ ok: true; data: T } | { ok: false; status: number; error: ApiError }> {
  const res = await fetch(path, {
    ...init,
    credentials: "include",
    headers: {
      "Content-Type": "application/json",
      ...(init.headers ?? {}),
    },
  });

  if (!res.ok) {
    let error: ApiError = { error: { message: "Request failed", code: "UNKNOWN" } };
    try {
      error = await res.json();
    } catch {
      // non-JSON error body
    }
    return { ok: false, status: res.status, error };
  }

  const data = (await res.json()) as T;
  return { ok: true, data };
}
