"use client";
import { toast } from "react-toastify";
import { useState, FormEvent } from "react";

type SearchResult = {
  chunkId: string;
  documentId: string;
  documentName: string;
  text: string;
  position: number;
  page?: number;
  score: number;
};

export function SearchBox({
  workspaceId,
  kbId,
}: {
  workspaceId: string;
  kbId: string;
}) {
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<SearchResult[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    const q = query.trim();
    if (!q) return;

    setError(null);
    setLoading(true);
    setResults(null);

    const res = await fetch(
      `/api/workspaces/${workspaceId}/knowledge-bases/${kbId}/documents/search?q=${encodeURIComponent(q)}&topK=5`,
      { credentials: "include" },
    );

    if (!res.ok) {
      const b = await res.json().catch(() => ({ error: { message: "Search failed" } }));
      setError(b.error?.message ?? "Search failed");
      setLoading(false);
      const message = b.error?.message ?? "Search failed";
setError(message);
toast.error(message);
      return;
    }

    const body = (await res.json()) as { data: SearchResult[] };
    setResults(body.data);
    setLoading(false);
  }

  return (
    <div className="space-y-4">
      <form onSubmit={onSubmit} className="flex gap-2">
        <input
          type="text"
          placeholder="Ask a question or search for a topic…"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          className="flex-1 rounded border border-gray-300 px-3 py-2"
        />
        <button
          type="submit"
          disabled={loading || !query.trim()}
          className="rounded bg-gray-900 px-4 py-2 text-white hover:bg-gray-800 disabled:opacity-50"
        >
          {loading ? "Searching…" : "Search"}
        </button>
      </form>

      {error && (
        <div className="rounded border border-red-200 bg-red-50 p-3 text-sm text-red-700">{error}</div>
      )}

      {results && results.length === 0 && (
        <p className="text-sm text-gray-500">
          No matches. Make sure documents have finished processing (status = ready) and that they
          contained extractable text.
        </p>
      )}

      {results && results.length > 0 && (
        <ul className="space-y-2">
          {results.map((r) => (
            <li key={r.chunkId} className="rounded border border-gray-200 bg-white p-4 shadow-sm">
              <div className="mb-1 flex items-center justify-between text-xs text-gray-500">
                <span>
                  {r.documentName}
                  {typeof r.page === "number" ? ` · page ${r.page + 1}` : ""}
                  {" · "}chunk {r.position}
                </span>
                <span className="font-mono">{r.score.toFixed(3)}</span>
              </div>
              <p className="text-sm text-gray-800 whitespace-pre-wrap">{r.text}</p>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}