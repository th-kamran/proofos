'use client';
import { useState, type ReactNode } from 'react';
/** Phones start with the search box and open the other filters on request. Wide screens always show them. */
export function Filters({ active, children }: { active: boolean; children: ReactNode }) {
  const [open, setOpen] = useState(active);
  return <>
    <button type="button" className="btn lg:hidden" aria-expanded={open} aria-controls="filters" onClick={() => setOpen(!open)}>{open ? 'Hide filters' : 'Filters'}</button>
    <div id="filters" className={`col-span-2 grid-cols-2 gap-4 lg:contents ${open ? 'grid' : 'hidden'}`}>{children}</div>
  </>;
}
