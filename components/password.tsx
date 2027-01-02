'use client';
import { useState, type InputHTMLAttributes, type ReactNode } from 'react';
/** A password you can look at while typing, which prevents more mistakes than asking for it twice. */
export function PasswordField({ label, hint, aside, ...rest }: InputHTMLAttributes<HTMLInputElement> & { label: string; hint?: ReactNode; aside?: ReactNode }) {
  const [seen, setSeen] = useState(false), id = `pw-${rest.name}`;
  return <div className="grid content-start gap-[7px]"><div className="flex items-baseline justify-between gap-4"><label htmlFor={id} className="font-medium">{label}</label>{aside}</div>
    <div className="relative"><input id={id} type={seen ? 'text' : 'password'} required maxLength={200} spellCheck={false} autoCapitalize="none" autoCorrect="off" className="field !pr-20" aria-describedby={hint ? `${id}-hint` : undefined} {...rest} /><button type="button" className="absolute inset-y-0 right-0 min-w-18 rounded-lg px-3 font-medium text-soft hover:text-chalk" aria-pressed={seen} aria-label={`Show ${label.toLowerCase()}`} onClick={() => setSeen(!seen)}>{seen ? 'Hide' : 'Show'}</button></div>
    {hint && <span id={`${id}-hint`} className="hint">{hint}</span>}</div>;
}
