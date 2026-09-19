/**
 * Instant skeleton for a single course room — shows immediately on click,
 * replaced as soon as data arrives. A loading boundary is what makes the
 * dynamic route prefetch-able (Next 16: dynamic routes don't prefetch
 * without loading.js).
 */
export default function CourseRoomLoading() {
  return (
    <div className="flex animate-pulse flex-col gap-6" aria-label="Loading course">
      <div className="flex flex-col gap-1.5">
        <div className="h-3 w-32 rounded t-active" />
        <div className="h-8 w-56 rounded-md t-active" />
        <div className="h-4 w-80 max-w-full rounded t-active" />
      </div>
      <div className="overflow-hidden rounded-xl border t-border t-card">
        {Array.from({ length: 3 }).map((_, i) => (
          <div key={i} className={i > 0 ? "border-t t-border-muted" : ""}>
            <div className="flex items-center gap-3 px-4 py-3">
              <div className="h-3 w-4 rounded t-active" />
              <div className="h-4 flex-1 rounded t-active" />
              <div className="h-3 w-16 rounded t-active" />
            </div>
            <div className="flex flex-col gap-2 border-t t-border-muted px-4 py-3 pl-12">
              {Array.from({ length: 2 }).map((_, j) => (
                <div key={j} className="h-5 w-full rounded t-active" />
              ))}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}