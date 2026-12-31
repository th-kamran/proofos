'use client';
export default function Problem({ reset }: { reset: () => void }) {
  return <div role="alert" className="grid max-w-[60ch] justify-items-start gap-4"><h1>This page could not load</h1><p className="text-muted">The database may be waking up or out of reach. Your records are not affected.</p><button type="button" className="btn btn-main" onClick={reset}>Try again</button></div>;
}
