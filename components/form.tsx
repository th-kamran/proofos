'use client';
import { cloneElement, createContext, useContext, useId, useState, useTransition, type ButtonHTMLAttributes, type FormEvent, type InputHTMLAttributes, type ReactElement, type ReactNode } from 'react';
import { unstable_isUnrecognizedActionError, unstable_rethrow } from 'next/navigation';
import { mutate, type Result } from '@/app/actions.ts';
import { keep, LATER } from './outbox.ts';
import { say, toast, Toaster } from './notice.tsx';
import { Ask, Dialog } from './overlay.tsx';
export { Dialog, toast, Toaster };

export class LocalError extends Error {}
/** What to say when no answer came back. */
const lost = (x: unknown): Result => ({ ok: false, message: x instanceof LocalError ? x.message : !navigator.onLine ? 'You are offline, so nothing was saved. Try again when you are connected.' : unstable_isUnrecognizedActionError(x) ? 'There is a new version of ProofOS, so nothing was saved. Reload the page and try again.' : 'The server could not be reached, so nothing was saved. Try again.' });
const Pending = createContext(false);
/** While something is being saved, closing the page asks first, because it would cancel the request. */
let saving = 0; const hold = (e: BeforeUnloadEvent) => e.preventDefault();
async function save(op: string, fd: FormData): Promise<Result> {
  if (!saving++) addEventListener('beforeunload', hold);
  const text = (k: string) => String(fd.get(k) ?? ''), title = text('_title') || text('description') || text('what'); fd.delete('_title');
  // Some things can wait for a connection. They carry a number, so that one that did arrive is not done twice.
  const later = async () => await keep(op, fd, title) ? { ok: true, message: 'Kept on this device. It is sent when you are online.' } : null; if (op in LATER) fd.set('_id', crypto.randomUUID());
  try { return (!navigator.onLine && await later()) || await mutate(op, fd); }
  catch (x) { unstable_rethrow(x); const kept = await later(); if (kept) return kept; throw x; }
  finally { if (!--saving) removeEventListener('beforeunload', hold); }
}
/** Like run, for values that hold a file. `loud`: whether success is worth a message. */
export async function send(op: string, fd: FormData, loud = true) {
  let r: Result; try { r = await save(op, fd); } catch (x) { unstable_rethrow(x); r = lost(x); }
  if (!r.ok) say({ text: r.message, bad: true }); else if (r.message && loud) toast(r.message);
  return r.ok;
}
/** Runs one operation from code, for menus and undo. */
export async function run(op: string, values: Record<string, string>) {
  const fd = new FormData(); for (const [k, v] of Object.entries(values)) fd.set(k, v);
  let r: Result;
  try { r = await save(op, fd); } catch (x) { unstable_rethrow(x); r = lost(x); }
  if (!r.ok) say({ text: r.message, bad: true }); else if (r.message) toast(r.message);
  return r.ok;
}

/** Sends its fields to one named operation. What was typed stays in place if anything goes wrong. */
export function Form({ op, children, className, id, values, reset, prepare, onDone }: { op: string; children: ReactNode; className?: string; id?: string; values?: Record<string, string>; reset?: boolean; prepare?: (fd: FormData) => void | Promise<void>; onDone?: () => void }) {
  const [error, setError] = useState(''), [pending, start] = useTransition();
  const submit = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault(); e.stopPropagation();
    if (pending) return;
    const form = e.currentTarget, fd = new FormData(form, (e.nativeEvent as SubmitEvent).submitter);
    setError('');
    start(async () => {
      let r: Result;
      try { await prepare?.(fd); r = await save(op, fd); }
      catch (x) {
        unstable_rethrow(x); // lets a redirect to the sign-in page through
        r = lost(x);
      }
      if (!r.ok) return setError(r.message);
      if (r.message) toast(r.message);
      if (reset) form.reset();
      onDone?.();
    });
  };
  return <form id={id} className={className} onSubmit={submit} onKeyDown={e => { if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) { e.preventDefault(); e.currentTarget.requestSubmit(); } }}>
    {values && Object.entries(values).map(([k, v]) => <input key={k} type="hidden" name={k} value={v} />)}
    <Pending value={pending}>{children}</Pending>
    {error && <p role="alert" className="w-full font-medium text-bad">{error}</p>}
  </form>;
}
/** A field with its name above it. A hint below it is read out as a description, not as part of the name. */
export function Field({ label, hint, live, className = '', children }: { label: ReactNode; hint?: ReactNode; live?: boolean; className?: string; children: ReactElement<Record<string, unknown>> }) {
  const id = useId();
  return <div className={`label ${className}`}><label htmlFor={`${id}f`} className="w-fit">{label}</label>{cloneElement(children, { id: `${id}f`, ...(hint && !live && { 'aria-describedby': id }) })}{hint && <span id={id} aria-live={live ? 'polite' : undefined} className="hint">{hint}</span>}</div>;
}
export function Check({ label, hint, ...input }: InputHTMLAttributes<HTMLInputElement> & { label: ReactNode; hint?: ReactNode }) {
  const id = useId();
  return <label className="check"><input type="checkbox" aria-describedby={hint ? id : undefined} {...input} /><span>{label}{hint && <span id={id} aria-hidden="true" className="hint block">{hint}</span>}</span></label>;
}
/** Keeps its width while it works, so nothing next to it moves. */
export function Submit({ children, busy, className = 'btn', ...rest }: ButtonHTMLAttributes<HTMLButtonElement> & { busy?: string }) {
  const pending = useContext(Pending);
  return <button {...rest} type="submit" className={`${className} ${busy ? 'grid' : ''}`} aria-disabled={pending}>{busy ? <><span className={`col-start-1 row-start-1 inline-flex items-center gap-2 ${pending ? 'invisible' : ''}`}>{children}</span><span className={`col-start-1 row-start-1 ${pending ? '' : 'invisible'}`} aria-hidden={!pending}>{busy}…</span></> : children}</button>;
}
/** One button that runs one operation. */
export const Do = ({ op, values, children, className, busy, onDone, label }: { op: string; values?: Record<string, string>; children: ReactNode; className?: string; busy?: string; onDone?: () => void; label?: string }) =>
  <Form op={op} values={values} onDone={onDone} className="contents"><Submit className={className} busy={busy} aria-label={label}>{children}</Submit></Form>;

/** For steps that cannot be undone: the button asks, and only the answer acts. */
export function Confirm({ op, values, label, question, yes, className = 'btn btn-text', prepare, children, onDone }: { op: string; values?: Record<string, string>; label: ReactNode; question: string; yes: string; className?: string; prepare?: (fd: FormData) => void; children?: ReactNode; onDone?: () => void }) {
  const [open, setOpen] = useState(false);
  return <><button type="button" className={className} onClick={() => setOpen(true)}>{label}</button><Sure {...{ op, values, question, yes, prepare, children, onDone }} open={open} close={() => setOpen(false)} /></>;
}
export function Sure({ open, close, op, values, question, yes, prepare, children, onDone }: { open: boolean; close: () => void; op: string; values?: Record<string, string>; question: string; yes: string; prepare?: (fd: FormData) => void; children?: ReactNode; onDone?: () => void }) {
  return <Ask open={open} close={close} question={question}><Form op={op} values={values} prepare={prepare} onDone={() => { close(); onDone?.(); }} className="grid gap-4">{children}
    <div className="flex flex-wrap gap-2"><Submit className="btn btn-now" busy="Working">{yes}</Submit><button type="button" className="btn" onClick={close}>Cancel</button></div></Form></Ask>;
}
