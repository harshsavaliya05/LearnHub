/** Section header for attendance pages (kicker + title + sub), matched to HR pages. */
export function AttHeader({
  kicker,
  title,
  sub,
}: {
  kicker: string;
  title: string;
  sub?: string;
}) {
  return (
    <div>
      <p className="t-kicker text-xs font-semibold tracking-[0.14em] uppercase">{kicker}</p>
      <h1 className="t-text text-3xl font-extrabold tracking-[-0.02em]">{title}</h1>
      {sub ? <p className="t-muted mt-1 max-w-xl text-sm leading-6">{sub}</p> : null}
    </div>
  );
}
