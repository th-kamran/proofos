'use client';
import { useEffect, useRef, useState, useSyncExternalStore, type ReactNode } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { AlertDialog } from '@base-ui/react/alert-dialog';
import { Drawer } from '@base-ui/react/drawer';
import { Menu } from '@base-ui/react/menu';
import { Tooltip } from '@base-ui/react/tooltip';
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
/** Slides up from the bottom on a phone, where the thumb is, and in from the side on a wide screen. Can be swiped away. */
export function Sheet({ open, hide, title, back, children }: { open: boolean; hide: () => void; title: ReactNode; back?: () => void; children: ReactNode }) {
  const wide = useWide();
  return <Drawer.Root open={open} onOpenChange={o => { if (!o) hide(); }} swipeDirection={wide ? 'right' : 'down'}>
    <Drawer.Portal><Drawer.Backdrop className="sheet-back" /><Drawer.Viewport className="sheet-view"><Drawer.Popup className="sheet">
      <div className="sheet-grip" />
      <div className={`sheet-head ${back ? '!pl-2' : ''}`}>{back && <button type="button" className="icon-btn" aria-label="Back" onClick={back}><Icon name="left" /></button>}<Drawer.Title className="flex-1 truncate">{title}</Drawer.Title><Drawer.Close className="icon-btn" aria-label="Close"><Icon name="close" /></Drawer.Close></div>
      <Drawer.Content className="sheet-body">{children}</Drawer.Content>
    </Drawer.Popup></Drawer.Viewport></Drawer.Portal>
  </Drawer.Root>;
}
/** A button with the panel it opens. */
export function Dialog({ label, title, className = 'btn', children }: { label: ReactNode; title: string; className?: string; children: (close: () => void) => ReactNode }) {
  const s = useSheet();
  return <><button type="button" className={className} aria-haspopup="dialog" onClick={s.show}>{label}</button><Sheet open={s.open} hide={s.hide} title={title}>{s.open && children(s.hide)}</Sheet></>;
}
/** Asks before a step that cannot be undone. */
export function Ask({ open, close, question, children }: { open: boolean; close: () => void; question: ReactNode; children: ReactNode }) {
  return <AlertDialog.Root open={open} onOpenChange={o => { if (!o) close(); }}><AlertDialog.Portal>
    <AlertDialog.Backdrop className="sheet-back !z-[79]" /><AlertDialog.Popup className="ask"><AlertDialog.Title className="text-lg leading-snug font-semibold [font-stretch:100%]">{question}</AlertDialog.Title>{children}</AlertDialog.Popup>
  </AlertDialog.Portal></AlertDialog.Root>;
}
export type MenuItem = { label: string; icon?: IconName; href?: string; onSelect?: () => void; danger?: boolean } | false | null | undefined;
export function More({ items, label = 'More actions', trigger, className = 'icon-btn', align = 'end', side }: { items: MenuItem[]; label?: string; trigger?: ReactNode; className?: string; align?: 'start' | 'end' | 'center'; side?: 'top' | 'bottom' }) {
  return <Menu.Root><Menu.Trigger className={className} aria-label={label}>{trigger ?? <Icon name="more" />}</Menu.Trigger><Menu.Portal><Menu.Positioner sideOffset={6} align={align} side={side} className="z-[70]"><Menu.Popup className="pop">
    {items.map(i => i && (i.href ? <Menu.LinkItem key={i.label} className="pop-item" render={<Link href={i.href} />} closeOnClick>{i.icon && <Icon name={i.icon} className="text-soft" />}{i.label}</Menu.LinkItem>
      : <Menu.Item key={i.label} className={`pop-item ${i.danger ? 'text-bad' : ''}`} onClick={i.onSelect}>{i.icon && <Icon name={i.icon} className={i.danger ? '' : 'text-soft'} />}{i.label}</Menu.Item>))}
  </Menu.Popup></Menu.Positioner></Menu.Portal></Menu.Root>;
}
export const Tips = ({ children }: { children: ReactNode }) => <Tooltip.Provider delay={450}>{children}</Tooltip.Provider>;
export const Tip = ({ text, children }: { text: ReactNode; children: React.ReactElement<Record<string, unknown>> }) =>
  <Tooltip.Root><Tooltip.Trigger render={children} /><Tooltip.Portal><Tooltip.Positioner sideOffset={8} className="z-[90]"><Tooltip.Popup className="tip">{text}</Tooltip.Popup></Tooltip.Positioner></Tooltip.Portal></Tooltip.Root>;
