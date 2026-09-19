/**
 * Instant skeleton — shows on View / Next / Previous click, replaced as soon
 * as data arrives. A loading boundary is what makes a dynamic route
 * prefetch-able (Next 16: dynamic routes don't prefetch without loading.js),
 * so navigation now feels instant.
 */
export default function CourseTopicLoading() {
  return (
    <div className="flex flex-col gap-6" aria-busy="true" aria-label="Loading topic">
      <section className="t-hero overflow-hidden rounded-2xl">
        <div className="t-hero-bar" />
        <div className="flex flex-col gap-4 p-5 sm:p-6">
          <div className="h-4 w-40 animate-pulse rounded bg-[var(--gh-active)]" />
          <div className="h-8 w-2/3 animate-pulse rounded bg-[var(--gh-active)]" />
          <div className="h-24 animate-pulse rounded-xl border t-border-muted bg-[var(--gh-canvas)]" />
        </div>
      </section>
      <section className="t-card rounded-lg border t-border-muted p-4">
        <div className="h-4 w-48 animate-pulse rounded bg-[var(--gh-active)]" />
        <div className="mt-3 h-16 animate-pulse rounded-md bg-[var(--gh-canvas)]" />
      </section>
      <section className="t-card rounded-lg border t-border-muted p-4">
        <div className="h-4 w-40 animate-pulse rounded bg-[var(--gh-active)]" />
        <div className="mt-3 h-16 animate-pulse rounded-md bg-[var(--gh-canvas)]" />
      </section>
    </div>
  );
}