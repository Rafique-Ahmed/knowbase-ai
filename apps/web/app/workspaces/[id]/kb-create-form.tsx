"use client";

import { useRouter } from "next/navigation";
import { useState, FormEvent } from "react";
import { toast } from "react-toastify";

function slugify(input: string): string {
  return input
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 60);
}

export function KbCreateForm({ workspaceId }: { workspaceId: string }) {
  const router = useRouter();
  const [name, setName] = useState("");
  const [slug, setSlug] = useState("");
  const [slugTouched, setSlugTouched] = useState(false);
  const [description, setDescription] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  function onNameChange(v: string) {
    setName(v);
    if (!slugTouched) setSlug(slugify(v));
  }

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setLoading(true);

    const body: Record<string, string> = { name, slug };
    if (description.trim()) body.description = description.trim();

    const res = await fetch(`/api/workspaces/${workspaceId}/knowledge-bases`, {
      method: "POST",
      credentials: "include",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });

    if (!res.ok) {
      const b = await res.json().catch(() => ({ error: { message: "Create failed" } }));
      const message = b.error?.message ?? "Create failed";
      setError(message);
      toast.error(message);
      setLoading(false);
      return;
    }

    toast.success(`Knowledge base "${name}" created`);
    setName("");
    setSlug("");
    setSlugTouched(false);
    setDescription("");
    setLoading(false);
    router.refresh();
  }

  return (
    <form
      onSubmit={onSubmit}
      className="space-y-3 rounded border border-gray-200 bg-gray-50 p-4"
    >
      <h3 className="font-medium text-gray-900">New knowledge base</h3>

      {error && (
        <div className="rounded border border-red-200 bg-red-50 p-2 text-sm text-red-700">
          {error}
        </div>
      )}

      <div className="grid grid-cols-2 gap-2">
        <input
          type="text"
          required
          minLength={2}
          maxLength={80}
          placeholder="Name"
          value={name}
          onChange={(e) => onNameChange(e.target.value)}
          className="rounded border border-gray-300 px-3 py-2"
        />
        <input
          type="text"
          required
          minLength={2}
          maxLength={60}
          pattern="[a-z0-9-]+"
          placeholder="slug"
          value={slug}
          onChange={(e) => {
            setSlugTouched(true);
            setSlug(e.target.value);
          }}
          className="rounded border border-gray-300 px-3 py-2 font-mono text-sm"
        />
      </div>

      <input
        type="text"
        maxLength={500}
        placeholder="Description (optional)"
        value={description}
        onChange={(e) => setDescription(e.target.value)}
        className="w-full rounded border border-gray-300 px-3 py-2"
      />

      <button
        type="submit"
        disabled={loading}
        className="rounded bg-gray-900 px-4 py-2 text-white hover:bg-gray-800 disabled:opacity-50"
      >
        {loading ? "Creating…" : "Create KB"}
      </button>
    </form>
  );
}
