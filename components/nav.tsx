'use client';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { Mark } from './ui.tsx';
const LINKS = [['/', 'Overview', 'Overview'], ['/missions', 'Daily Missions', 'Missions'], ['/evidence', 'Evidence Vault', 'Vault'], ['/goals', 'Goals', 'Goals'], ['/analytics', 'Analytics', 'Analytics'], ['/coach', 'Accountability Coach', 'Coach'], ['/settings', 'Settings', 'Settings']] as const;
export function Nav() {
  const path = usePathname(), here = (h: string) => (h === '/' ? path === '/' : path.startsWith(h)) ? 'page' as const : undefined;
  const order = [0, 1, 2, 4, 3, 5, 6].map(i => LINKS[i]);
  return <>
    <aside className="sticky top-0 hidden h-dvh w-60 flex-none flex-col gap-8 border-r border-line px-4 py-7 lg:flex">
      <Link href="/" className="flex items-center gap-2.5 px-3 text-lg font-bold [font-stretch:115%]"><Mark state="verified" />ProofOS</Link>
      <nav aria-label="Main" className="grid gap-1">{order.map(([h, l]) => <Link key={h} href={h} aria-current={here(h)} className="rounded-lg px-3 py-2.5 text-muted hover:text-ink aria-[current]:bg-raised aria-[current]:font-semibold aria-[current]:text-ink">{l}</Link>)}</nav>
    </aside>
    <nav aria-label="Main" className="fixed inset-x-0 bottom-0 z-40 flex border-t border-line bg-bg px-1 pb-[env(safe-area-inset-bottom)] lg:hidden">
      {LINKS.slice(0, 4).map(([h, , s]) => <Link key={h} href={h} aria-current={here(h)} className="grid min-h-15 flex-1 place-items-center border-t-2 border-transparent text-sm text-muted aria-[current]:border-ink aria-[current]:font-semibold aria-[current]:text-ink">{s}</Link>)}
      <details key={path} className="group flex-1"><summary className={`grid min-h-15 place-items-center border-t-2 text-sm [&::-webkit-details-marker]:hidden ${LINKS.slice(4).some(l => here(l[0])) ? 'border-ink font-semibold' : 'border-transparent text-muted'}`}>More</summary>
        <div className="absolute right-2 bottom-full mb-2 grid w-60 rounded-xl border border-line bg-raised p-2 shadow-2xl">{LINKS.slice(4).map(([h, l]) => <Link key={h} href={h} aria-current={here(h)} className="rounded-lg px-3 py-3 aria-[current]:bg-bg aria-[current]:font-semibold">{l}</Link>)}</div></details>
    </nav>
  </>;
}
