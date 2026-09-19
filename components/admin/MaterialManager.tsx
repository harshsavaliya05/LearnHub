"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";

import { createClient } from "@/lib/supabase/client";
import { ConfirmDialog } from "@/components/portal/ConfirmDialog";
import {
  createMaterial,
  deleteMaterial,
  type Material,
  type MaterialKind,
} from "@/lib/supabase/courses";

const MAX_BYTES = 104857600; // 100 MB (matches the storage bucket limit)

function formatSize(bytes: number | null): string {
  if (!bytes) return "";
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1048576) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / 1048576).toFixed(1)} MB`;
}

function detectKind(url: string): MaterialKind {
  return /youtu\.?be(\.com|\/)/i.test(url) ? "youtube" : "link";
}

const KIND_LABEL: Record<MaterialKind, string> = {
  pdf: "PDF",
  video: "VIDEO",
  youtube: "YOUTUBE",
  link: "LINK",
};

/**
 * HR study-material manager per topic: upload PDF/video files straight to
 * Supabase Storage, or attach YouTube / external links. Files play for
 * interns via public URLs; deleting removes the row and the stored file.
 */
export function MaterialManager({
  courseId,
  topicId,
  initialMaterials,
}: {
  courseId: string;
  topicId: string;
  initialMaterials: Material[];
}) {
  const router = useRouter();
  const [pdfFile, setPdfFile] = useState<File | null>(null);
  const [pdfTitle, setPdfTitle] = useState("");
  const [videoFile, setVideoFile] = useState<File | null>(null);
  const [videoTitle, setVideoTitle] = useState("");
  const [linkUrl, setLinkUrl] = useState("");
  const [linkTitle, setLinkTitle] = useState("");
  const [busy, setBusy] = useState(false);
  const [pendingDelete, setPendingDelete] = useState<{ id: string; title: string } | null>(null);
  const [status, setStatus] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const refresh = () => router.refresh();

  const handleUpload = async (kind: "pdf" | "video") => {
    const file = kind === "pdf" ? pdfFile : videoFile;
    const title = kind === "pdf" ? pdfTitle : videoTitle;
    if (!file || busy) return;
    if (file.size > MAX_BYTES) {
      setError("File must be under 100 MB.");
      return;
    }
    setBusy(true);
    setError(null);
    setStatus(`Uploading ${file.name}…`);

    const supabase = createClient();
    const safe = file.name.replace(/[^a-zA-Z0-9._-]/g, "_");
    const path = `${topicId}/${Date.now()}-${safe}`;
    const { error: uploadError } = await supabase.storage
      .from("course-materials")
      .upload(path, file, { contentType: file.type || undefined });

    if (uploadError) {
      setBusy(false);
      setStatus(null);
      setError(
        /row-level security|policy/i.test(uploadError.message)
          ? "Upload blocked by the database. Run lib/supabase/materials.sql in SQL Editor, then sign in again."
          : `Upload failed: ${uploadError.message}`,
      );
      return;
    }

    const { data } = supabase.storage.from("course-materials").getPublicUrl(path);
    const result = await createMaterial(courseId, topicId, {
      kind,
      title: title.trim() || file.name,
      url: data.publicUrl,
      file_path: path,
      mime: file.type || undefined,
      size_bytes: file.size,
    });
    setBusy(false);
    setStatus(null);
    if (!result.ok) {
      setError(result.message);
      return;
    }
    if (kind === "pdf") {
      setPdfFile(null);
      setPdfTitle("");
    } else {
      setVideoFile(null);
      setVideoTitle("");
    }
    refresh();
  };

  const handleAddLink = async () => {
    if (busy) return;
    const url = linkUrl.trim();
    if (!url) {
      setError("Paste a YouTube or website URL first.");
      return;
    }
    setBusy(true);
    setError(null);
    const result = await createMaterial(courseId, topicId, {
      kind: detectKind(url),
      title: linkTitle.trim() || url,
      url,
    });
    setBusy(false);
    if (!result.ok) {
      setError(result.message);
      return;
    }
    setLinkUrl("");
    setLinkTitle("");
    refresh();
  };

  const handleDelete = async (id: string) => {
    if (busy) return;
    setBusy(true);
    setError(null);
    const result = await deleteMaterial(courseId, id);
    setBusy(false);
    setPendingDelete(null);
    if (!result.ok) {
      setError(result.message);
      return;
    }
    refresh();
  };

  return (
    <div className="flex flex-col gap-3">
      <div className="grid gap-3 md:grid-cols-3">
        <div className="t-panel flex flex-col gap-2 rounded-md border t-border-muted p-3">
          <p className="t-text text-xs font-bold">Upload PDF</p>
          <input
            type="file"
            accept="application/pdf,.pdf"
            disabled={busy}
            onChange={(e) => setPdfFile(e.target.files?.[0] ?? null)}
            aria-label="Choose a PDF file"
            className="t-muted text-xs file:mr-2 file:rounded-md file:border file:border-[var(--gh-border-strong)] file:bg-[var(--gh-active)] file:px-2.5 file:py-1.5 file:text-xs file:font-semibold file:text-[var(--gh-ink)] disabled:opacity-60"
          />
          <input
            value={pdfTitle}
            onChange={(e) => setPdfTitle(e.target.value)}
            disabled={busy}
            placeholder="Title (optional, defaults to file name)"
            aria-label="PDF title"
            className="primer-input !h-9 text-[13px]"
          />
          <button type="button" disabled={busy || !pdfFile} onClick={() => handleUpload("pdf")} className="btn-mini w-auto self-start">
            {busy ? "Working…" : "Upload PDF"}
          </button>
        </div>

        <div className="t-panel flex flex-col gap-2 rounded-md border t-border-muted p-3">
          <p className="t-text text-xs font-bold">Upload video</p>
          <input
            type="file"
            accept="video/*"
            disabled={busy}
            onChange={(e) => setVideoFile(e.target.files?.[0] ?? null)}
            aria-label="Choose a video file"
            className="t-muted text-xs file:mr-2 file:rounded-md file:border file:border-[var(--gh-border-strong)] file:bg-[var(--gh-active)] file:px-2.5 file:py-1.5 file:text-xs file:font-semibold file:text-[var(--gh-ink)] disabled:opacity-60"
          />
          <input
            value={videoTitle}
            onChange={(e) => setVideoTitle(e.target.value)}
            disabled={busy}
            placeholder="Title (optional, defaults to file name)"
            aria-label="Video title"
            className="primer-input !h-9 text-[13px]"
          />
          <button type="button" disabled={busy || !videoFile} onClick={() => handleUpload("video")} className="btn-mini w-auto self-start">
            {busy ? "Working…" : "Upload video"}
          </button>
        </div>

        <div className="t-panel flex flex-col gap-2 rounded-md border t-border-muted p-3">
          <p className="t-text text-xs font-bold">Add YouTube / website link</p>
          <input
            value={linkUrl}
            onChange={(e) => setLinkUrl(e.target.value)}
            disabled={busy}
            placeholder="https://youtube.com/watch?v=…"
            aria-label="Video or website URL"
            className="primer-input !h-9 font-mono text-[13px]"
          />
          <input
            value={linkTitle}
            onChange={(e) => setLinkTitle(e.target.value)}
            disabled={busy}
            placeholder="Title (optional)"
            aria-label="Link title"
            className="primer-input !h-9 text-[13px]"
          />
          <button type="button" disabled={busy} onClick={handleAddLink} className="btn-mini w-auto self-start">
            {busy ? "Working…" : "Add link"}
          </button>
        </div>
      </div>

      {status ? (
        <p role="status" className="t-accent text-xs font-semibold">
          {status}
        </p>
      ) : null}
      {error ? (
        <p role="alert" className="t-red text-xs leading-5">
          {error}
        </p>
      ) : null}

      {initialMaterials.length === 0 ? null : (
        <ul className="flex flex-col gap-2">
          {initialMaterials.map((m) => (
            <li
              key={m.id}
              className="t-panel flex flex-wrap items-center gap-2 rounded-md border t-border-muted p-2.5"
            >
              <span className="primer-label shrink-0">{KIND_LABEL[m.kind]}</span>
              <span className="t-text min-w-0 flex-1 truncate text-xs font-semibold" title={m.title}>
                {m.title}
              </span>
              {m.size_bytes ? (
                <span className="primer-label primer-label-blue shrink-0 rounded-md px-2 font-mono">
                  {formatSize(m.size_bytes)}
                </span>
              ) : null}
              <a
                href={m.url}
                target="_blank"
                rel="noreferrer"
                className="btn-mini shrink-0"
              >
                Open
              </a>
              <button
                type="button"
                disabled={busy}
                onClick={() => setPendingDelete({ id: m.id, title: m.title })}
                className="btn-mini btn-mini-danger shrink-0"
              >
                Delete
              </button>
            </li>
          ))}
        </ul>
      )}
      {pendingDelete ? (
        <ConfirmDialog
          title={`Delete “${pendingDelete.title}”?`}
          message="This removes this study material (and its stored file, if any). This cannot be undone."
          busy={busy}
          onCancel={() => !busy && setPendingDelete(null)}
          onConfirm={() => handleDelete(pendingDelete.id)}
        />
      ) : null}
    </div>
  );
}
