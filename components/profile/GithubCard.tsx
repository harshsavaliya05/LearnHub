"use client";

import { useEffect, useState } from "react";

import { GlassCard, SectionHead, StatTile } from "./cards";

type GhStats = {
  public_repos: number;
  followers: number;
  following: number;
  created_at: string;
  bio: string | null;
  company: string | null;
  location: string | null;
};

/** Live public GitHub stats (no token needed). Fails soft — card hides on error. */
export function GithubCard({ username, profileUrl }: { username: string; profileUrl: string }) {
  const [stats, setStats] = useState<GhStats | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let live = true;
    fetch(`https://api.github.com/users/${encodeURIComponent(username)}`)
      .then((r) => {
        if (!r.ok) throw new Error("github");
        return r.json();
      })
      .then((j) => {
        if (!live) return;
        setStats({
          public_repos: j.public_repos ?? 0,
          followers: j.followers ?? 0,
          following: j.following ?? 0,
          created_at: j.created_at ?? "",
          bio: j.bio ?? null,
          company: j.company ?? null,
          location: j.location ?? null,
        });
      })
      .catch(() => live && setFailed(true));
    return () => {
      live = false;
    };
  }, [username]);

  if (failed || !stats) return null;

  return (
    <GlassCard>
      <SectionHead
        title="GitHub Activity"
        sub="Live public data from github.com"
        action={
          <a href={profileUrl} target="_blank" rel="noreferrer" className="btn-primer-secondary !w-auto px-4">
            View GitHub
          </a>
        }
      />
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <StatTile label="Repositories" value={String(stats.public_repos)} accent="muted" />
        <StatTile label="Followers" value={String(stats.followers)} accent="blue" />
        <StatTile label="Following" value={String(stats.following)} accent="muted" />
        <StatTile
          label="On GitHub since"
          value={stats.created_at ? String(new Date(stats.created_at).getFullYear()) : "—"}
          accent="green"
        />
      </div>
    </GlassCard>
  );
}
