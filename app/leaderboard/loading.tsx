export default function LeaderboardLoading() {
  return (
    <div className="flex animate-pulse flex-col gap-6" aria-label="Loading leaderboard">
      <div className="flex items-center justify-between gap-3">
        <div className="h-8 w-48 rounded-md t-active" />
        <div className="h-6 w-32 rounded-full t-active" />
      </div>
      <div className="rounded-xl border t-border t-card p-5">
        <div className="h-4 w-24 rounded t-active" />
        <div className="mt-2 h-8 w-40 rounded t-active" />
        <div className="mt-3 h-2 w-full rounded-full t-active" />
      </div>
      {Array.from({ length: 4 }).map((_, i) => (
        <div key={i} className="flex items-center gap-3 rounded-xl border t-border t-card p-4">
          <div className="h-10 w-10 rounded-full t-active" />
          <div className="h-10 w-10 rounded-full t-active" />
          <div className="h-4 flex-1 rounded t-active" />
          <div className="h-4 w-16 rounded t-active" />
        </div>
      ))}
    </div>
  );
}
