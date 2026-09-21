export function AttendanceSkeleton() {
  return (
    <div className="flex animate-pulse flex-col gap-6" aria-label="Loading">
      <div className="flex flex-col gap-2">
        <div className="t-active h-3 w-32 rounded" />
        <div className="t-active h-8 w-56 rounded-md" />
        <div className="t-active h-4 w-80 max-w-full rounded" />
      </div>
      <div className="att-glass overflow-hidden">
        <div className="t-active h-10 w-full rounded-t-md" />
        {Array.from({ length: 8 }).map((_, i) => (
          <div key={i} className="flex items-center gap-3 border-t py-3 pl-4 pr-6" style={{ borderColor: "rgba(255,255,255,0.07)" }}>
            <div className="t-active h-3 w-40 rounded" />
            <div className="t-active h-3 flex-1 rounded" />
            <div className="t-active h-3 w-24 rounded" />
          </div>
        ))}
      </div>
    </div>
  );
}