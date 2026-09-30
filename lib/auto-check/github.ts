/** Minimal GitHub fetch: tree + code blobs, no token needed for public repos. */

import type { RepoFile } from "./types";

export const MAX_FILES = 20;
export const MAX_FILE_CHARS = 30_000;

const CODE_EXT = new Set([
  "js", "jsx", "ts", "tsx", "mjs", "cjs",
  "py", "java", "c", "cpp", "cc", "cs", "go", "rs", "rb", "php",
  "html", "css", "json", "txt",
]);

const SKIP_DIRS = new Set([
  "node_modules", ".git", "dist", "build", ".next", "out",
  "coverage", ".vercel", "vendor", "__pycache__", ".idea", ".vscode",
]);

function headers(): Record<string, string> {
  const h: Record<string, string> = {
    Accept: "application/vnd.github+json",
    "User-Agent": "learnhub-auto-check",
  };
  const token = process.env.GITHUB_TOKEN;
  if (token) h.Authorization = `Bearer ${token}`;
  return h;
}

/** "https://github.com/user/repo" (or with /tree/…, .git) → {owner, repo}. */
export function parseRepoUrl(url: string): { owner: string; repo: string } | null {
  const m = url
    .trim()
    .replace(/\.git\/?$/, "")
    .match(/^https?:\/\/github\.com\/([^/\s]+)\/([^/\s]+)(?:\/.*)?$/i);
  if (!m) return null;
  return { owner: m[1], repo: m[2] };
}

async function getJson(url: string): Promise<{ ok: true; data: unknown } | { ok: false; status: number }> {
  const res = await fetch(url, { headers: headers(), cache: "no-store" });
  if (!res.ok) return { ok: false, status: res.status };
  return { ok: true, data: await res.json() };
}

/**
 * Fetch code files from a public repo (default branch). Returns an empty
 * list with a reason when the repo is unreachable, private, or empty.
 */
export async function fetchRepoFiles(
  owner: string,
  repo: string,
): Promise<{ files: RepoFile[]; error: string | null }> {
  const repoRes = await getJson(`https://api.github.com/repos/${owner}/${repo}`);
  if (!repoRes.ok) {
    if (repoRes.status === 404) return { files: [], error: "Repo not found or private." };
    if (repoRes.status === 403) return { files: [], error: "GitHub rate limit hit — try again in a few minutes." };
    return { files: [], error: `GitHub repo check failed (HTTP ${repoRes.status}).` };
  }
  const defaultBranch = (repoRes.data as { default_branch?: string }).default_branch ?? "main";

  const treeRes = await getJson(
    `https://api.github.com/repos/${owner}/${repo}/git/trees/${defaultBranch}?recursive=1`,
  );
  if (!treeRes.ok) return { files: [], error: "Could not read the repo file list." };
  const tree = (treeRes.data as { tree?: { path: string; type: string }[] }).tree ?? [];

  const picked = tree
    .filter((n) => n.type === "blob")
    .map((n) => n.path)
    .filter((p) => {
      const parts = p.split("/");
      if (parts.some((seg) => SKIP_DIRS.has(seg))) return false;
      const ext = p.split(".").pop()?.toLowerCase() ?? "";
      return CODE_EXT.has(ext);
    })
    .slice(0, MAX_FILES);

  const files: RepoFile[] = [];
  for (const path of picked) {
    const blobRes = await getJson(
      `https://api.github.com/repos/${owner}/${repo}/contents/${encodeURIComponent(path)}?ref=${defaultBranch}`,
    );
    if (!blobRes.ok) continue;
    const blob = blobRes.data as { content?: string; encoding?: string; size?: number };
    if (blob.encoding !== "base64" || !blob.content) continue;
    let text = "";
    try {
      text = Buffer.from(blob.content, "base64").toString("utf8");
    } catch {
      continue;
    }
    const truncated = text.length > MAX_FILE_CHARS;
    files.push({ path, text: truncated ? text.slice(0, MAX_FILE_CHARS) : text, truncated });
  }
  return { files, error: null };
}
