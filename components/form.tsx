'use client';
import { createContext, useContext, useEffect, useId, useRef, useState, useTransition, type ButtonHTMLAttributes, type FormEvent, type ReactNode } from 'react';
import { unstable_rethrow } from 'next/navigation';
import { mutate, type Result } from '@/app/actions.ts';

export class LocalError extends Error {}
const Pending = createContext(false);
export const toast = (message: string) => window.dispatchEvent(new CustomEvent('toast', { detail: message }));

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
      try { await prepare?.(fd); r = await mutate(op, fd); }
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
  return <form id={id} className={className} onSubmit={submit} noValidate={false}>
    {values && Object.entries(values).map(([k, v]) => <input key={k} type="hidden" name={k} value={v} />)}
    <Pending value={pending}>{children}</Pending>
    {error && <p role="alert" className="w-full font-medium text-bad">{error}</p>}
  </form>;
}
export function Submit({ children, busy, className = 'btn', ...rest }: ButtonHTMLAttributes<HTMLButtonElement> & { busy?: string }) {
  const pending = useContext(Pending);
  return <button {...rest} type="submit" className={className} aria-disabled={pending}>{pending && busy ? busy : children}</button>;
}
/** One button that runs one operation. */
export const Do = ({ op, values, children, className, busy, onDone }: { op: string; values?: Record<string, string>; children: ReactNode; className?: string; busy?: string; onDone?: () => void }) =>
  <Form op={op} values={values} onDone={onDone} className="contents"><Submit className={className} busy={busy}>{children}</Submit></Form>;

/** For steps that cannot be undone: the first press asks, the second acts. */
export function Confirm({ op, values, label, question, yes, className = 'btn btn-text', prepare, children }: { op: string; values?: Record<string, string>; label: string; question: string; yes: string; className?: string; prepare?: (fd: FormData) => void; children?: ReactNode }) {
  const [open, setOpen] = useState(false);
  if (!open) return <button type="button" className={className} onClick={() => setOpen(true)}>{label}</button>;
  return <Form op={op} values={values} prepare={prepare} onDone={() => setOpen(false)} className="grid w-full gap-3 rounded-lg bg-raised p-4">
    <p>{question}</p>{children}
    <div className="flex flex-wrap gap-2"><Submit className="btn btn-main" busy="Working">{yes}</Submit><button type="button" autoFocus className="btn" onClick={() => setOpen(false)}>Cancel</button></div>
  </Form>;
}
export function Dialog({ label, title, className = 'btn', children }: { label: ReactNode; title: string; className?: string; children: (close: () => void) => ReactNode }) {
  const [open, setOpen] = useState(false), ref = useRef<HTMLDialogElement>(null), id = useId();
  useEffect(() => { if (open && !ref.current?.open) ref.current?.showModal(); }, [open]);
  const close = () => { ref.current?.close(); setOpen(false); };
  return <>
    <button type="button" className={className} onClick={() => setOpen(true)}>{label}</button>
    {open && <dialog ref={ref} aria-labelledby={id} onClose={() => setOpen(false)}>
      <div className="mb-4 flex items-start justify-between gap-4"><h2 id={id}>{title}</h2><button type="button" className="btn btn-text -my-2.5" onClick={close}>Close</button></div>
      {children(close)}
    </dialog>}
  </>;
}
export function Toaster() {
  const [text, setText] = useState(''), timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  useEffect(() => {
    const show = (e: Event) => { setText((e as CustomEvent<string>).detail); clearTimeout(timer.current); timer.current = setTimeout(() => setText(''), 5000); };
    window.addEventListener('toast', show); return () => { window.removeEventListener('toast', show); clearTimeout(timer.current); };
  }, []);
  return <div role="status" className="pointer-events-none fixed inset-x-4 top-4 z-50 flex justify-center lg:top-auto lg:right-8 lg:bottom-8 lg:justify-end">{text && <p className="max-w-[60ch] rounded-lg bg-ink px-4 py-3 font-medium text-bg shadow-lg">{text}</p>}</div>;
}
