'use client';
import { useTransition } from 'react';
export default function Problem({ retry }: { retry: () => void }) {
  const [busy, start] = useTransition();
  return <div role="alert" className="grid max-w-[60ch] justify-items-start gap-4"><h1>This page could not load</h1><p className="text-muted">The database may be waking up or out of reach. Your records are not affected.</p><button type="button" className="btn btn-main" aria-disabled={busy} onClick={() => { if (!busy) start(retry); }}>{busy ? 'Trying again' : 'Try again'}</button></div>;
}
