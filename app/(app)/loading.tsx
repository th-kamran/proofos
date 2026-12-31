export default function Loading() {
  return <div role="status" className="grid gap-6"><span className="sr-only">Loading</span>{['h-10 w-2/3', 'h-5 w-full', 'h-40 w-full', 'h-40 w-full'].map((c, i) => <div key={i} className={`animate-pulse rounded-lg bg-surface ${c}`} />)}</div>;
}
