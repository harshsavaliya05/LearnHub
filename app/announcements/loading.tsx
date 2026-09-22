export default function InternAnnouncementsLoading() {
  return (
    <div className="flex animate-pulse flex-col gap-6" aria-label="Loading announcements">
      <div className="flex items-center justify-between gap-3">
        <div className="h-8 w-56 rounded-md t-active" />
        <div className="h-6 w-32 rounded-full t-active" />
      </div>
      {Array.from({ length: 2 }).map((_, i) => (
        <div key={i} className="rounded-xl border t-border t-card p-5">
          <div className="h-6 w-36 rounded-full t-active" />
          <div className="mt-3 h-4 w-full rounded t-active" />
          <div className="mt-2 h-4 w-2/3 rounded t-active" />
        </div>
      ))}
    </div>
  );
}
