export default function InternSubmissionsLoading() {
  return (
    <div className="flex animate-pulse flex-col gap-6" aria-label="Loading submissions">
      <div className="flex flex-col gap-1.5">
        <div className="h-3 w-32 rounded t-active" />
        <div className="h-8 w-56 rounded-md t-active" />
        <div className="h-4 w-80 max-w-full rounded t-active" />
      </div>
      {Array.from({ length: 3 }).map((_, i) => (
        <div key={i} className="rounded-xl border t-border t-card p-4">
          <div className="h-4 w-2/3 rounded t-active" />
          <div className="mt-2 h-3 w-1/3 rounded t-active" />
          <div className="mt-3 h-12 w-full rounded-lg t-active" />
        </div>
      ))}
    </div>
  );
}
