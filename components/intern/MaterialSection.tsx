import type { Material } from "@/lib/supabase/courses";

/** Extracts the 11-char YouTube video id from watch / share / embed URLs. */
function youtubeId(url: string): string | null {
  const m = url.match(
    /(?:youtube\.com\/(?:watch\?v=|embed\/|shorts\/)|youtu\.be\/)([A-Za-z0-9_-]{11})/,
  );
  return m?.[1] ?? null;
}

function formatSize(bytes: number | null): string {
  if (!bytes) return "";
  if (bytes < 1048576) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / 1048576).toFixed(1)} MB`;
}

/**
 * Read-only study-material viewer: PDFs open/download, uploaded videos play
 * inline, YouTube links embed, external links open in a new tab.
 */
export function MaterialSection({ materials }: { materials: Material[] }) {
  if (materials.length === 0) {
    return <p className="t-faint text-sm">No study materials for this topic yet.</p>;
  }

  return (
    <div className="flex flex-col gap-3">
      {materials.map((m) => {
        if (m.kind === "video") {
          return (
            <div key={m.id} className="t-card overflow-hidden rounded-lg border t-border-muted">
              <p className="t-text px-4 pt-3 text-sm font-bold">{m.title}</p>
              <div className="p-4 pt-2">
                <video
                  controls
                  preload="metadata"
                  src={m.url}
                  className="aspect-video w-full rounded-md bg-black"
                />
              </div>
            </div>
          );
        }

        if (m.kind === "youtube") {
          const id = youtubeId(m.url);
          if (!id) {
            return (
              <a
                key={m.id}
                href={m.url}
                target="_blank"
                rel="noreferrer"
                className="t-card group flex items-center gap-2 rounded-lg border t-border-muted p-4 text-sm font-semibold transition-colors hover:bg-[var(--gh-active)]"
              >
                <span className="primer-label shrink-0">LINK</span>
                <span className="t-text min-w-0 flex-1 truncate">{m.title}</span>
                <span className="t-accent transition-transform group-hover:translate-x-0.5">→</span>
              </a>
            );
          }
          return (
            <div key={m.id} className="t-card overflow-hidden rounded-lg border t-border-muted">
              <p className="t-text px-4 pt-3 text-sm font-bold">{m.title}</p>
              <div className="p-4 pt-2">
                <iframe
                  src={`https://www.youtube-nocookie.com/embed/${id}`}
                  title={m.title}
                  allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                  allowFullScreen
                  loading="lazy"
                  className="aspect-video w-full rounded-md border t-border-muted"
                />
              </div>
            </div>
          );
        }

        const isPdf = m.kind === "pdf";
        return (
          <div
            key={m.id}
            className="t-card flex flex-wrap items-center gap-2 rounded-lg border t-border-muted p-3.5"
          >
            <span className="primer-label shrink-0">{isPdf ? "PDF" : "LINK"}</span>
            <span className="t-text min-w-0 flex-1 truncate text-sm font-semibold" title={m.title}>
              {m.title}
            </span>
            {m.size_bytes ? (
              <span className="primer-label primer-label-blue rounded-md px-2 font-mono">
                {formatSize(m.size_bytes)}
              </span>
            ) : null}
            <a
              href={m.url}
              target="_blank"
              rel="noreferrer"
              className="btn-mini shrink-0"
            >
              {isPdf ? "View PDF" : "Open"}
            </a>
            {isPdf ? (
              <a href={m.url} download className="btn-mini shrink-0">
                Download
              </a>
            ) : null}
          </div>
        );
      })}
    </div>
  );
}
