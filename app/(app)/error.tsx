'use client';
import { useTransition } from 'react';
import { Block } from '@/components/ui.tsx';
export default function Problem({ retry }: { retry: () => void }) {
  const [busy, start] = useTransition();
  return <div role="alert" className="grid max-w-[56ch] justify-items-start gap-5"><Block state="missed" size={56} /><h1>This page could not load</h1><p className="text-lg text-soft">The database may be waking up or out of reach. Your records are not affected.</p><button type="button" className="btn btn-now" aria-disabled={busy} onClick={() => { if (!busy) start(retry); }}>{busy ? 'Trying again…' : 'Try again'}</button></div>;
}
