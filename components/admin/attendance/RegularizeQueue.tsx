"use client";

import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";

import { BackButton } from "@/components/portal/BackButton";
import { SearchBar } from "@/components/portal/SearchBar";
import { formatMinutes, formatTime } from "@/lib/supabase/attendance-utils";
import { reviewRegularization, type AttendanceLog, type InternMember } from "@/lib/supabase/attendance";

type RegularizeQueueProps = {
  requests: Array<AttendanceLog & { member: InternMember | null }>;
};

export function RegularizeQueue({ requests }: RegularizeQueueProps) {
  const router = useRouter();
  const [busyId, setBusyId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [query, setQuery] = useState("");

  const handle = async (id: string, approve: boolean) => {
    setBusyId(id);
    setError(null);
    const res = await reviewRegularization(id, approve);
    setBusyId(null);
    if (!res.ok) {
      setError(res.message);
      return;
    }
    router.refresh();
  };

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return requests;
    return requests.filter((r) => {
      const name = (r.member?.full_name ?? r.member?.email ?? "").toLowerCase();
      return (
        name.includes(q) ||
        r.date.includes(q) ||
        (r.regularize_reason ?? "").toLowerCase().includes(q)
      );
    });
  }, [requests, query]);

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <BackButton href="/admin/attendance" label="Live Board" />
          <p className="t-kicker mt-3 text-xs font-semibold tracking-[0.14em] uppercase">HR workspace</p>
          <h1 className="t-text text-3xl font-extrabold tracking-[-0.02em]">Regularizations</h1>
          <p className="t-muted mt-1 max-w-xl text-sm leading-6">
            Missed-punch requests where interns asked for a time correction —{" "}
            <b>{requests.length}</b> waiting.
          </p>
        </div>
      </div>

      {error ? <p className="flash flash-error">{error}</p> : null}

      {requests.length === 0 ? (
        <div className="att-glass">
          <div className="relative p-8 text-center">
            <p className="t-text text-sm font-semibold">All clear</p>
            <p className="t-muted mt-1 text-sm">No pending regularization requests.</p>
          </div>
        </div>
      ) : (
        <section className="att-glass overflow-hidden">
          <div className="relative">
            <div className="border-b border-[rgba(255,255,255,0.10)] px-4 py-3 sm:px-5">
              <SearchBar value={query} onChange={setQuery} placeholder="Search by name, date or reason…" label="Search requests" />
            </div>
            <div className="overflow-auto">
              <div className="min-w-[860px]">
                <div className="t-muted flex border-b border-[rgba(255,255,255,0.10)] bg-[rgba(0,0,0,0.22)] px-4 py-2.5 text-[11px] font-bold tracking-wider uppercase sm:px-5">
                  <div className="w-52 shrink-0">Member</div>
                  <div className="w-52 shrink-0">Requested</div>
                  <div className="min-w-0 flex-1">Remark</div>
                  <div className="w-64 shrink-0 text-right">Review</div>
                </div>
                {filtered.length === 0 ? (
                  <p className="t-faint p-6 text-center text-sm">No requests match “{query}”.</p>
                ) : (
                  filtered.map((r, i) => (
                    <div
                      key={r.id}
                      className={`flex items-center gap-0 px-4 py-3.5 sm:px-5 ${
                        i > 0 ? "border-t border-[rgba(255,255,255,0.07)]" : ""
                      } hover:bg-[rgba(255,255,255,0.03)]`}
                    >
                      <div className="flex w-52 shrink-0 items-center gap-2.5 pr-3">
                        <span className="t-active t-accent flex h-9 w-9 shrink-0 items-center justify-center rounded-full avatar-3d text-xs font-extrabold">
                          {(r.member?.full_name ?? r.member?.email ?? "?").slice(0, 2).toUpperCase()}
                        </span>
                        <div className="min-w-0">
                          <p className="t-text truncate text-[13px] font-bold">
                            {r.member?.full_name || r.member?.email || "Unknown"}
                          </p>
                          <p className="t-faint text-[11px]">{r.date}</p>
                        </div>
                      </div>
                      <div className="w-52 shrink-0 pr-3">
                        <p className="att-monitor t-text text-xs font-bold">
                          {formatTime(r.check_in_time)} → {formatTime(r.check_out_time)}
                        </p>
                        <p className="t-faint att-monitor text-[11px]">
                          {formatMinutes(r.total_minutes)} logged
                        </p>
                      </div>
                      <div className="min-w-0 flex-1 pr-3">
                        <p className="t-muted line-clamp-2 text-[13px] leading-5">
                          {r.regularize_reason || "—"}
                        </p>
                      </div>
                      <div className="flex w-64 shrink-0 items-center justify-end gap-2">
                        <span className="att-pill att-pill-amber">
                          <span className="dot" />
                          Pending
                        </span>
                        <button
                          type="button"
                          disabled={busyId === r.id}
                          onClick={() => handle(r.id, false)}
                          className="btn-primer-secondary"
                          style={{ width: "auto", padding: "0 14px", height: 34, fontSize: 12 }}
                        >
                          {busyId === r.id ? "…" : "Reject"}
                        </button>
                        <button
                          type="button"
                          disabled={busyId === r.id}
                          onClick={() => handle(r.id, true)}
                          className="btn-primer-primary"
                          style={{ width: "auto", padding: "0 18px", height: 34, fontSize: 12, borderRadius: 6 }}
                        >
                          {busyId === r.id ? "Saving…" : "Approve"}
                        </button>
                      </div>
                    </div>
                  ))
                )}
              </div>
            </div>
          </div>
        </section>
      )}
    </div>
  );
}
