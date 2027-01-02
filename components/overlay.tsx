'use client';
import { useEffect, useRef, useState, useSyncExternalStore, type ComponentType, type ReactNode } from 'react';
import dynamic from 'next/dynamic';
import { useSearchParams } from 'next/navigation';
import { Icon, type IconName } from './icons.tsx';

const media = (q: string) => ({ on: (f: () => void) => { const m = matchMedia(q); m.addEventListener('change', f); return () => m.removeEventListener('change', f); }, now: () => matchMedia(q).matches });
const WIDE = media('(min-width: 48rem)'), DESK = media('(min-width: 64rem)');
export const useWide = () => useSyncExternalStore(WIDE.on, WIDE.now, () => false);
/** Wide enough for the bar at the top. Narrower screens have the buttons at the bottom. */
export const useDesk = () => useSyncExternalStore(DESK.on, DESK.now, () => false);

/** Open state for a panel. On a phone the Back button closes the panel instead of leaving the page. */
export function useSheet(start = false) {
  const [open, setOpen] = useState(start), added = useRef(false); // whether this panel put a step in the history
  useEffect(() => { const back = () => { added.current = false; setOpen(false); }; addEventListener('popstate', back); return () => removeEventListener('popstate', back); }, []);
  return {
    open,
    show: () => { if (!added.current) { added.current = true; history.pushState(null, ''); } setOpen(true); },
    hide: () => { setOpen(false); if (added.current) { added.current = false; history.back(); } },
    /** For a link inside the panel that replaces the panel's own step in the history. */
    drop: () => { added.current = false; setOpen(false); },
  };
}
/** A panel whose content is in the address: links can open it, and Back closes it. It remembers the steps it added to the history, so closing takes all of them back. */
export function useAddress(key: 'task' | 'goal') {
  const params = useSearchParams(), steps = useRef<string[]>([]), id = params.get(key);
  useEffect(() => { const back = () => { const at = location.pathname + location.search; while (steps.current.length && steps.current.at(-1) !== at) steps.current.pop(); }; addEventListener('popstate', back); return () => removeEventListener('popstate', back); }, []);
  const url = (item?: string | null, view?: string) => { const p = new URLSearchParams(location.search); p.delete(key); p.delete('do'); if (item) p.set(key, item); if (view) p.set('do', view); return location.pathname + (p.size ? `?${p}` : ''); };
  return {
    id, view: params.get('do'),
    show: (item: string, view?: string) => { const to = url(item, view); steps.current.push(to); history.pushState(null, '', to); },
    hide: () => { const n = steps.current.length; steps.current = []; if (n) history.go(-n); else history.replaceState(null, '', url()); },
    /** From a view inside the panel to its first page. */
    back: () => { if (steps.current.length > 1) return history.back(); const to = url(id); steps.current = steps.current.map(() => to); history.replaceState(null, '', to); },
  };
}
/* Panels, questions and menus are fetched with the first one that opens, or once the page is quiet. Until then a page does not pay for them. */
const load = { drawer: () => import('./drawer.tsx'), ask: () => import('./ask.tsx'), menu: () => import('./menu.tsx') };
export const warmOverlays = () => { for (const f of Object.values(load)) void f().catch(() => {}); };
const Drawer = dynamic(() => load.drawer().then(m => m.DrawerView).catch(() => Plain), { ssr: false }), AskView = dynamic(() => load.ask().then(m => m.AskView).catch(() => PlainAsk), { ssr: false });
/** The same panel without movement, for when the connection went away before the real one was fetched. */
function Plain({ open, hide, title, back, children }: SheetProps) {
  useEffect(() => { if (!open) return; const k = (e: KeyboardEvent) => { if (e.key === 'Escape') hide(); }; addEventListener('keydown', k); return () => removeEventListener('keydown', k); });
  return open && <><div className="sheet-back" onClick={hide} /><div className="sheet-view pointer-events-none"><div role="dialog" aria-modal="true" aria-label={typeof title === 'string' ? title : undefined} className="sheet pointer-events-auto"><div className="sheet-grip" /><div className={`sheet-head ${back ? '!pl-2' : ''}`}>{back && <button type="button" className="icon-btn" aria-label="Back" onClick={back}><Icon name="left" /></button>}<h2 className="flex-1 truncate">{title}</h2><button type="button" className="icon-btn" aria-label="Close" onClick={hide}><Icon name="close" /></button></div><div className="sheet-body">{children}</div></div></div></>;
}
const PlainAsk = ({ open, close, question, children }: AskProps) => open && <><div className="sheet-back !z-[79]" onClick={close} /><div role="alertdialog" aria-modal="true" className="ask"><p className="text-lg leading-snug font-semibold">{question}</p>{children}</div></>;
/** Whether something was open at least once. From then on it stays, so that it can also close with a movement. */
const useOnce = (open: boolean) => { const [used, setUsed] = useState(open); if (open && !used) setUsed(true); return used || open; };
export type SheetProps = { open: boolean; hide: () => void; title: ReactNode; back?: () => void; children: ReactNode };
/** Slides up from the bottom on a phone, where the thumb is, and in from the side on a wide screen. Can be swiped away. */
export const Sheet = (p: SheetProps) => useOnce(p.open) ? <Drawer {...p} /> : null;
export type AskProps = { open: boolean; close: () => void; question: ReactNode; children: ReactNode };
/** Asks before a step that cannot be undone. */
export const Ask = (p: AskProps) => useOnce(p.open) ? <AskView {...p} /> : null;
/** A button with the panel it opens. */
export function Dialog({ label, title, className = 'btn', children }: { label: ReactNode; title: string; className?: string; children: (close: () => void) => ReactNode }) {
  const s = useSheet();
  return <><button type="button" className={className} aria-haspopup="dialog" onClick={s.show}>{label}</button><Sheet open={s.open} hide={s.hide} title={title}>{s.open && children(s.hide)}</Sheet></>;
}
export type MenuItem = { label: string; icon?: IconName; href?: string; onSelect?: () => void; danger?: boolean } | false | null | undefined;
export type MenuProps = { items: MenuItem[]; label?: string; trigger?: ReactNode; className?: string; align?: 'start' | 'end' | 'center'; side?: 'top' | 'bottom' };
/** A button with a menu. */
export function More({ label = 'More actions', className = 'icon-btn', ...p }: MenuProps) {
  const [View, setView] = useState<ComponentType<MenuProps> | null>(null), fetch = () => load.menu().then(m => setView(() => m.MenuView)).catch(() => {});
  return View ? <View label={label} className={className} {...p} /> : <button type="button" className={className} aria-label={label} aria-haspopup="menu" onPointerEnter={() => void load.menu()} onClick={() => void fetch()}>{p.trigger ?? <Icon name="more" />}</button>;
}
