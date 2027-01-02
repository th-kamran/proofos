'use client';
import { useEffect, useState } from 'react';
import dynamic from 'next/dynamic';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { useBoard } from './board-pick.tsx';
import { RunningPill } from './day.tsx';
import { Install, SignOut, useSignOut } from './device.tsx';
import { Icon, type IconName } from './icons.tsx';
import { Key, PAGES, type Add } from './pages.tsx';
import { takeShared, type Shared } from './outbox.ts';
import { More, Sheet, useSheet } from './overlay.tsx';
import { Prove, QuickAdd, Slip, warm } from './panels.tsx';
import { Block, DayBar } from './ui.tsx';
import { BOARDS, type Board } from '@/lib/labels.ts';
import type { GoalOption, TaskView } from '@/lib/view.ts';

type Props = { name: string; board: Board; date: string; tasks: TaskView[]; running: TaskView | null; locked: boolean; closed: boolean; goals: GoalOption[]; known: string[] };
const Palette = dynamic(() => import('./palette.tsx').then(m => m.Palette), { ssr: false }); // not part of the first load
const typing = (e: KeyboardEvent) => e.target instanceof HTMLElement && (e.target.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName));
const Logo = () => <Link href="/" className="flex items-center gap-2.5 text-[21px] leading-none font-bold [font-stretch:84%]"><Block state="verified" size={19} /><span translate="no">ProofOS</span></Link>;

export function Shell({ name, board, date, tasks, running, locked, closed, goals, known }: Props) {
  const path = usePathname(), router = useRouter(), here = (h: string) => (h === '/' ? path === '/' : path.startsWith(h)) ? 'page' as const : undefined;
  const add = useSheet(), [what, setWhat] = useState<Add>('menu'), more = useSheet(), paint = useBoard(), [find, setFind] = useState(false), [quiet, setQuiet] = useState(false), [given, setGiven] = useState<Shared | null>(null), out = useSignOut();
  const open = (w: Add) => { setWhat(w); add.show(); }, plan = tasks.filter(t => !t.late), atDay = path === '/' || path.startsWith('/missions'), choices = (locked ? tasks : []).filter(t => t.status !== 'completed' || t.level === 'none' || t.level === 'self_reported').sort((a, b) => Number(!!b.running_since) - Number(!!a.running_since) || a.priority - b.priority);
  useEffect(() => { // once the page has loaded and the phone has nothing else to do, the panels and the search menu are fetched, so they open at once and work offline
    const go = () => { setQuiet(true); warm(); }, soon = () => 'requestIdleCallback' in window ? requestIdleCallback(go, { timeout: 2000 }) : setTimeout(go, 500); if (document.readyState === 'complete') soon(); else addEventListener('load', soon, { once: true }); return () => removeEventListener('load', soon);
  }, []);
  useEffect(() => { // from a long press on the app icon of a phone
    const p = new URLSearchParams(location.search), w = p.get('add'); if (w !== 'prove' && w !== 'slip' && w !== 'task' && w !== 'shared') return;
    p.delete('add'); history.replaceState(history.state, '', location.pathname + (p.size ? `?${p}` : '')); if (w === 'shared') void takeShared().then(g => { setGiven(g); open('prove'); }); else open(w);
  }, []);
  useEffect(() => {
    const keys = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') { e.preventDefault(); setFind(f => !f); return; }
      if (typing(e) || e.ctrlKey || e.metaKey || e.altKey || document.querySelector('[role=dialog],[role=alertdialog],[role=menu]')) return;
      const k = e.key.toLowerCase(); if (k === 'p') open('prove'); else if (k === 't') open('task'); else if (k === 'd') open('slip'); else if (k === '/') setFind(true); else return;
      e.preventDefault();
    };
    addEventListener('keydown', keys); return () => removeEventListener('keydown', keys);
  });
  const adds: [Add, IconName, string, string, string][] = [['prove', 'camera', 'Prove something', 'A photo, a file, a link or your own words', 'P'], ['task', 'plus', locked ? 'Add an unplanned task' : 'Plan a task', locked ? 'On the record, not in the score' : 'For today’s plan', 'T'], ['slip', 'leak', 'Log a distraction', 'Or a break you planned', 'D']];
  return <>
    <a href="#content" className="btn btn-now fixed top-3 left-3 z-[95] -translate-y-24 focus:translate-y-0">Skip to the page</a>
    <header className="sticky top-0 z-40 hidden bg-board lg:block">
      <div className="mx-auto flex h-17 max-w-[1240px] items-center gap-5 px-8 xl:px-10"><Logo />
        <nav aria-label="Main" className="flex">{PAGES.slice(0, 6).map(([h, l, s]) => <Link key={h} href={h} aria-current={here(h)} className="rounded-md px-2.5 py-2 font-medium whitespace-nowrap text-soft hover:text-chalk aria-[current]:font-semibold aria-[current]:text-chalk xl:px-3"><span className="max-xl:hidden">{l}</span><span className="xl:hidden" aria-hidden={l !== s}>{s}</span></Link>)}</nav>
        <div className="ml-auto flex items-center gap-1">{running && !atDay && <RunningPill t={running} compact />}
          <button type="button" className="btn btn-text btn-sm !gap-2.5 whitespace-nowrap" onClick={() => setFind(true)}><Icon name="search" size={18} />Search<Key>Ctrl K</Key></button>
          <More label="Add" trigger={<Icon name="plus" size={22} />} items={adds.map(([w, icon, label]) => ({ icon, label, onSelect: () => open(w) }))} />
          <More label="Your account" className="ml-1 grid size-9 place-items-center rounded-md border-[1.5px] border-faint font-semibold hover:border-chalk" trigger={name.slice(0, 1).toUpperCase() || 'P'} items={[{ label: 'Settings', icon: 'settings', href: '/settings' }, ...(Object.keys(BOARDS) as Board[]).filter(b => b !== board).map(b => ({ label: `Use the ${BOARDS[b].name.toLowerCase()}`, icon: 'board' as const, onSelect: () => paint(b) })), { label: 'Sign out', icon: 'out', onSelect: out }]} /></div></div>
      {!atDay && plan.length > 0 && <Link href="/missions" aria-label="Today’s commitments" className="thin block px-8 pb-1 xl:px-10"><div className="mx-auto max-w-[1160px]"><DayBar tasks={plan} closed={closed} height={7} /></div></Link>}
    </header>

    <div className="tabbar fixed inset-x-0 bottom-0 z-40 bg-board pb-[env(safe-area-inset-bottom,0px)] lg:hidden">
      {running && path !== '/' && !path.startsWith('/missions') && <div className="px-3 pb-2"><RunningPill t={running} /></div>}
      {!atDay && plan.length > 0 && <div className="thin px-3 pb-1"><DayBar tasks={plan} closed={closed} height={7} /></div>}
      <nav aria-label="Main" className="grid h-16 grid-cols-5 border-t border-line">
        {[0, 1].map(i => PAGES[i]).map(tab)}
        <button type="button" aria-label="Add" className="grid place-items-center" onClick={() => open('menu')}><span className="grid h-11 w-12 place-items-center rounded-lg border-[1.75px] border-chalk transition-transform duration-100 active:scale-95"><Icon name="plus" size={24} /></span></button>
        {tab(PAGES[2])}
        <button type="button" aria-haspopup="dialog" onClick={more.show} className={`grid content-center justify-items-center gap-1 text-[13px] leading-none ${PAGES.slice(3).some(p => here(p[0])) ? 'font-semibold text-chalk' : 'text-soft'}`}><Icon name="more" size={22} />More</button>
      </nav>
    </div>

    <Sheet open={more.open} hide={more.hide} title="More"><nav aria-label="More pages" className="grid gap-1">{PAGES.slice(3).map(([h, l, , icon]) => <Link key={h} href={h} aria-current={here(h)} onClick={more.drop} replace className="flex min-h-13 items-center gap-4 rounded-lg px-2 text-lg font-medium active:bg-raise aria-[current]:font-semibold"><Icon name={icon} size={22} className="text-soft" />{l}</Link>)}
      <button type="button" className="flex min-h-13 items-center gap-4 rounded-lg px-2 text-left text-lg font-medium active:bg-raise" onClick={() => { more.hide(); setFind(true); }}><Icon name="search" size={22} className="text-soft" />Search</button></nav>
      <div className="seg mt-5 border-t border-line pt-5">{(Object.keys(BOARDS) as Board[]).map(b => <button key={b} type="button" aria-pressed={b === board} data-pressed={b === board || undefined} className="flex-1" onClick={() => paint(b)}>{BOARDS[b].name}</button>)}</div>
      <div className="mt-3 -ml-2.5 flex flex-wrap justify-between gap-2"><SignOut className="btn btn-text"><Icon name="out" size={18} />Sign out</SignOut><Install className="btn btn-text"><Icon name="download" size={18} />Install the app</Install></div></Sheet>

    <Sheet open={add.open} hide={add.hide} title={what === 'menu' ? 'Add' : what === 'prove' ? 'Add evidence' : what === 'task' ? (locked ? 'Add an unplanned task' : 'Plan a task') : 'Where did the time go?'}>
      {what === 'menu' ? <div className="grid gap-1.5">{adds.map(([w, icon, label, hint]) => <button key={w} type="button" className="btn !grid w-full grid-cols-[24px_minmax(0,1fr)] !justify-normal gap-x-4 !border-line !px-4 !py-3.5 text-left" onClick={() => setWhat(w)}><Icon name={icon} size={22} className="text-soft" /><span className="text-lg">{label}<span className="block text-sm font-normal text-soft">{hint}</span></span></button>)}</div>
        : what === 'prove' ? <Prove key={given ? 'given' : 'own'} given={given} choices={choices} close={() => { setGiven(null); add.hide(); }} /> : what === 'slip' ? <Slip date={date} tasks={tasks} known={known} close={add.hide} />
        : closed ? <p className="text-soft">Today is closed, so nothing can be added to it. <Link href="/missions?date=next" className="link" onClick={add.drop} replace>Plan tomorrow</Link> instead.</p> : <QuickAdd date={date} tasks={tasks} goals={goals} locked={locked} done={add.hide} focus />}
    </Sheet>
    {(quiet || find) && <Palette open={find} close={() => setFind(false)} go={h => { setFind(false); router.push(h); }} add={w => { setFind(false); open(w); }} adds={adds} paint={b => { setFind(false); paint(b); }} board={board} review={locked && !closed} />}
  </>;
  function tab([h, , s, icon]: typeof PAGES[number]) { return <Link key={h} href={h} aria-current={here(h)} className="grid content-center justify-items-center gap-1 text-[13px] leading-none text-soft aria-[current]:font-semibold aria-[current]:text-chalk"><Icon name={icon} size={22} />{s}</Link>; }
}
