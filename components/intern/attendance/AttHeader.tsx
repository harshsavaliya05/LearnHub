/** Premium section header for attendance pages (kicker + title + sub). */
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
    <div className="relative">
      <p className="att-num-tick">{kicker}</p>
      <h1 className="t-text mt-1.5 text-3xl font-extrabold tracking-[-0.02em] sm:text-4xl">
        {title}
      </h1>
      {sub ? <p className="t-muted mt-2 max-w-xl text-sm leading-6">{sub}</p> : null}
    </div>
  );
}