"use client";

import { useState, FormEvent } from "react";
import { toast } from "react-toastify";

type Citation = {
  index: number;
  chunkId: string;
  documentId: string;
  documentName: string;
  text: string;
  page?: number;
  score: number;
};

type AskResult = {
  answer: string;
  citations: Citation[];
};

export function AskBox({
  workspaceId,
  kbId,
}: {
  workspaceId: string;
  kbId: string;
}) {
  const [question, setQuestion] = useState("");
  const [result, setResult] = useState<AskResult | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [unavailable, setUnavailable] = useState(false);
  const [loading, setLoading] = useState(false);

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    const q = question.trim();
    if (!q) return;

    setError(null);
    setUnavailable(false);
    setResult(null);
    setLoading(true);

    const res = await fetch(
      `/api/workspaces/${workspaceId}/knowledge-bases/${kbId}/documents/ask`,
      {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ question: q }),
      },
    );

    if (res.status === 503) {
      setUnavailable(true);
      setLoading(false);
      return;
    }

    if (res.status === 429) {
      toast.error("Too many questions. Wait a minute and try again.");
      setLoading(false);
      return;
    }

    if (!res.ok) {
      const b = await res
        .json()
        .catch(() => ({ error: { message: "Request failed" } }));
      const message = b.error?.message ?? "Request failed";
      setError(message);
      toast.error(message);
      setLoading(false);
      return;
    }

    const body = (await res.json()) as { data: AskResult };
    setResult(body.data);
    setLoading(false);
  }

  return (
    <div className="space-y-4">
      <form onSubmit={onSubmit} className="space-y-2">
        <textarea
          rows={3}
          placeholder="Ask a question about this knowledge base…"
          value={question}
          onChange={(e) => setQuestion(e.target.value)}
          disabled={unavailable}
          className="w-full rounded border border-gray-300 px-3 py-2 disabled:bg-gray-100"
        />
        <div className="flex items-center gap-2">
          <button
            type="submit"
            disabled={loading || unavailable || !question.trim()}
            className="rounded bg-gray-900 px-4 py-2 text-white hover:bg-gray-800 disabled:opacity-50"
          >
            {loading ? "Thinking…" : "Ask AI"}
          </button>
          <span className="text-xs text-gray-500">Grounded in this KB only</span>
        </div>
      </form>

      {unavailable && (
        <div className="rounded border border-yellow-200 bg-yellow-50 p-3 text-sm text-yellow-900">
          <p className="font-medium">AI answers are not enabled.</p>
          <p className="mt-1">
            Set <code className="rounded bg-yellow-100 px-1">GEMINI_API_KEY</code>{" "}
            and{" "}
            <code className="rounded bg-yellow-100 px-1">GEMINI_ENABLED=true</code>{" "}
            in <code className="rounded bg-yellow-100 px-1">apps/api/.env</code>.
            Search below still works.
          </p>
        </div>
      )}

      {error && (
        <div className="rounded border border-red-200 bg-red-50 p-3 text-sm text-red-700">
          {error}
        </div>
      )}

      {result && (
        <div className="space-y-4 rounded border border-gray-200 bg-white p-4 shadow-sm">
          <div>
            <h3 className="mb-2 text-sm font-medium text-gray-500">Answer</h3>
            <p className="whitespace-pre-wrap text-gray-900">{result.answer}</p>
          </div>

          {result.citations.length > 0 && (
            <div>
              <h3 className="mb-2 text-sm font-medium text-gray-500">
                Sources ({result.citations.length})
              </h3>
              <ol className="space-y-2">
                {result.citations.map((c) => (
                  <li
                    key={c.chunkId}
                    className="rounded border border-gray-200 bg-gray-50 p-3 text-sm"
                  >
                    <div className="mb-1 flex items-center justify-between text-xs text-gray-500">
                      <span>
                        [{c.index}] {c.documentName}
                        {typeof c.page === "number"
                          ? ` · page ${c.page + 1}`
                          : ""}
                      </span>
                      <span className="font-mono">{c.score.toFixed(3)}</span>
                    </div>
                    <p className="whitespace-pre-wrap text-gray-800">{c.text}</p>
                  </li>
                ))}
              </ol>
            </div>
          )}
        </div>
      )}
    </div>
  );
}