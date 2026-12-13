"use client";

import { useRouter } from "next/navigation";
import { toast } from "react-toastify";
import { useState, ChangeEvent, FormEvent } from "react";

export function DocumentUpload({
  workspaceId,
  kbId,
}: {
  workspaceId: string;
  kbId: string;
}) {
  const router = useRouter();
  const [file, setFile] = useState<File | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [uploading, setUploading] = useState(false);

  function onFileChange(e: ChangeEvent<HTMLInputElement>) {
    setError(null);
    const f = e.target.files?.[0] ?? null;
    setFile(f);
  }

async function onSubmit(e: FormEvent) {
  e.preventDefault();
  if (!file) {
    toast.error("Choose a PDF first");
    return;
  }
  setError(null);
  setUploading(true);

  const fd = new FormData();
  fd.append("file", file);

  const toastId = toast.loading(`Uploading ${file.name}…`);

  try {
    const res = await fetch(
      `/api/workspaces/${workspaceId}/knowledge-bases/${kbId}/documents`,
      { method: "POST", credentials: "include", body: fd },
    );

    if (!res.ok) {
      const body = await res.json().catch(() => ({ error: { message: "Upload failed" } }));
      throw new Error(body.error?.message ?? "Upload failed");
    }

    const body = await res.json();
    toast.update(toastId, {
      render: `${body.data.originalName} ready — ${body.data.chunkCount} chunks`,
      type: "success",
      isLoading: false,
      autoClose: 4000,
    });

    setFile(null);
    const input = document.getElementById("file-input") as HTMLInputElement | null;
    if (input) input.value = "";
    router.refresh();
  } catch (err) {
    toast.update(toastId, {
      render: err instanceof Error ? err.message : "Upload failed",
      type: "error",
      isLoading: false,
      autoClose: 5000,
    });
  } finally {
    setUploading(false);
  }
}

  return (
    <form
      onSubmit={onSubmit}
      className="space-y-3 rounded border border-gray-200 bg-gray-50 p-4"
    >
      <h3 className="font-medium text-gray-900">Upload PDF</h3>

      {error && (
        <div className="rounded border border-red-200 bg-red-50 p-2 text-sm text-red-700">
          {error}
        </div>
      )}

      <input
        id="file-input"
        type="file"
        accept="application/pdf,.pdf"
        onChange={onFileChange}
        className="block w-full text-sm text-gray-700 file:mr-3 file:rounded file:border-0 file:bg-gray-900 file:px-3 file:py-2 file:text-sm file:text-white hover:file:bg-gray-800"
      />

      <button
        type="submit"
        disabled={uploading || !file}
        className="rounded bg-gray-900 px-4 py-2 text-white hover:bg-gray-800 disabled:opacity-50"
      >
        {uploading ? "Uploading + processing…" : "Upload"}
      </button>

      <p className="text-xs text-gray-500">
        Max 15 MB. Extraction + local embedding runs synchronously — large PDFs
        may take a few seconds.
      </p>
    </form>
  );
}
