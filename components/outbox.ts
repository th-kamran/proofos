'use client';
// Things done without a connection are kept on this device and sent by the service worker, see public/sw.js.
import { useSyncExternalStore } from 'react';
export type Kept = { id: string; op: string; fields: [string, string | File][]; title: string; at: number; error?: string };
export type Shared = { files: File[]; text: string };
/** What can wait. Everything else needs an answer from the server right away. */
export const LATER: Record<string, string> = { completeTask: 'Done', addEvidence: 'Proof', logDistraction: 'Distraction', saveNotes: 'Notes' };

const db = () => new Promise<IDBDatabase>((ok, no) => { const r = indexedDB.open('proofos', 1); r.onupgradeneeded = () => { r.result.createObjectStore('out', { keyPath: 'id' }); r.result.createObjectStore('shared', { keyPath: 'id' }); }; r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error); });
async function use<T>(store: 'out' | 'shared', mode: IDBTransactionMode, fn: (s: IDBObjectStore) => IDBRequest): Promise<T> { const d = await db(); try { return await new Promise<T>((ok, no) => { const t = d.transaction(store, mode), r = fn(t.objectStore(store)); t.oncomplete = () => ok(r.result as T); t.onerror = t.onabort = () => no(t.error); }); } finally { d.close(); } }

const NONE: Kept[] = []; let list = NONE; const ears = new Set<() => void>();
export async function look() { try { const now = (await use<Kept[]>('out', 'readonly', s => s.getAll())).sort((a, b) => a.at - b.at); if (now.length || list.length) { list = now.length ? now : NONE; ears.forEach(f => f()); } } catch { /* no storage here, so nothing was kept either */ } return list; }
export const useKept = () => useSyncExternalStore(f => { ears.add(f); return () => { ears.delete(f); }; }, () => list, () => NONE);
/** The service worker, once it is running. It does not have to be in charge of this page yet, which it is not on a first visit. */
const worker = async () => { const reg = await navigator.serviceWorker?.getRegistration().catch(() => undefined); return reg?.active ? reg : undefined; };
/** Asks the service worker to send now, and the phone to do it by itself as soon as there is a connection. */
export async function sendKept() { (await worker())?.active?.postMessage('send'); }
/** Keeps one thing for later. Only where a service worker can send it. */
export async function keep(op: string, fd: FormData, title: string): Promise<boolean> {
  const reg = await worker(); if (!(op in LATER) || !reg || (op === 'addEvidence' && fd.get('kind') === 'link')) return false; // a link has to be opened by the server
  const id = String(fd.get('_id') ?? crypto.randomUUID());
  try { await use('out', 'readwrite', s => s.put({ id, op, title, at: Date.now(), fields: [...fd].filter(([k]) => k !== '_id') } satisfies Kept)); } catch { return false; }
  await look(); await (reg as ServiceWorkerRegistration & { sync?: { register: (tag: string) => Promise<void> } }).sync?.register('outbox').catch(() => {});
  return true;
}
export async function discard(id: string) { await use('out', 'readwrite', s => s.delete(id)); await look(); }
/** Takes what another app shared into ProofOS. It can be taken once. */
export async function takeShared(): Promise<Shared | null> { try { const x = await use<Shared | undefined>('shared', 'readonly', s => s.get('latest')); if (x) await use('shared', 'readwrite', s => s.delete('latest')); return x ?? null; } catch { return null; } }
/** Before signing out: nothing of this person stays on the device. */
export async function forget() { try { for (const s of ['out', 'shared'] as const) await use(s, 'readwrite', x => x.clear()); await Promise.all((await caches.keys()).filter(k => k.startsWith('pages')).map(k => caches.delete(k))); } catch { /* storage is off, so nothing was kept */ } }
