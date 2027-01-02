'use client';
import { cloneElement, createContext, useContext, useId, useState, useTransition, type ButtonHTMLAttributes, type FormEvent, type InputHTMLAttributes, type ReactElement, type ReactNode } from 'react';
import { unstable_rethrow } from 'next/navigation';
import { toast as show, Toaster as Sonner } from 'sonner';
import { mutate, type Result } from '@/app/actions.ts';
import { Ask, Dialog, useDesk } from './overlay.tsx';
export { Dialog };

export class LocalError extends Error {}
const Pending = createContext(false);
/** Only the latest step can be undone, so there is never a second Undo that means something else. */
export const toast = (message: string, undo?: () => void) => show(message, undo && { id: 'undo', action: { label: 'Undo', onClick: undo }, duration: 7000 });
/** While something is being saved, closing the page asks first, because it would cancel the request. */
let saving = 0; const hold = (e: BeforeUnloadEvent) => e.preventDefault();
async function save(op: string, fd: FormData) {
  if (!saving++) addEventListener('beforeunload', hold);
  try { return await mutate(op, fd); } finally { if (!--saving) removeEventListener('beforeunload', hold); }
}
/** Like run, for values that hold a file. `say`: whether success is worth a message. */
export async function send(op: string, fd: FormData, say = true) {
  let r: Result; try { r = await save(op, fd); } catch (x) { unstable_rethrow(x); r = { ok: false, message: 'The server could not be reached, so nothing was saved. Try again.' }; }
  if (!r.ok) show.error(r.message); else if (r.message && say) show(r.message);
  return r.ok;
}
/** Runs one operation from code, for menus and undo. */
export async function run(op: string, values: Record<string, string>) {
  const fd = new FormData(); for (const [k, v] of Object.entries(values)) fd.set(k, v);
  let r: Result;
  try { r = await save(op, fd); } catch (x) { unstable_rethrow(x); r = { ok: false, message: 'The server could not be reached, so nothing was saved. Try again.' }; }
  if (!r.ok) show.error(r.message); else if (r.message) show(r.message);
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
        r = { ok: false, message: x instanceof LocalError ? x.message : navigator.onLine ? 'The server could not be reached, so nothing was saved. Try again.' : 'You are offline, so nothing was saved. Try again when you are connected.' };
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
/** Messages stay away from the thumb: at the top on a phone, where no buttons are, and at the bottom on a wide screen. */
export const Toaster = () => <Sonner position={useDesk() ? 'bottom-center' : 'top-center'} offset={{ bottom: 28, top: 20 }} mobileOffset={{ top: 'calc(10px + env(safe-area-inset-top, 0px))' }} gap={8} toastOptions={{ unstyled: true, classNames: { toast: 'flex w-full items-center gap-4 rounded-[10px] bg-chalk px-4 py-3 text-board shadow-[0_2px_6px_rgb(0_0_0/.18),0_14px_36px_rgb(0_0_0/.28)]', content: 'flex-1', title: 'text-[15px] leading-snug font-medium', error: '!bg-bad', actionButton: 'flex-none rounded-md px-2 py-1 font-semibold underline underline-offset-4' } }} />;
