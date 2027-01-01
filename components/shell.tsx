'use client';
import { useEffect, useState, useTransition } from 'react';
import dynamic from 'next/dynamic';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { leave } from '@/app/actions.ts';
import { useBoard } from './board-pick.tsx';
import { Compose } from './compose.tsx';
import { RunningPill } from './day.tsx';
import { Slip } from './distraction.tsx';
import { Icon, type IconName } from './icons.tsx';
import { Key, PAGES, type Add } from './pages.tsx';
import { More, Sheet, useSheet } from './overlay.tsx';
import { Prove } from './prove.tsx';
import { Block, DayBar } from './ui.tsx';
import { BOARDS, type Board } from '@/lib/labels.ts';
import type { GoalOption, TaskView } from '@/lib/view.ts';

type Props = { name: string; board: Board; date: string; tasks: TaskView[]; running: TaskView | null; locked: boolean; closed: boolean; goals: GoalOption[]; known: string[]; room: number[] };
const Palette = dynamic(() => import('./palette.tsx').then(m => m.Palette), { ssr: false }); // not part of the first load
const typing = (e: KeyboardEvent) => e.target instanceof HTMLElement && (e.target.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName));
const Logo = () => <Link href="/" className="flex items-center gap-2.5 text-[21px] leading-none font-bold [font-stretch:84%]"><Block state="verified" size={19} /><span translate="no">ProofOS</span></Link>;

export function Shell({ name, board, date, tasks, running, locked, closed, goals, known, room }: Props) {
  const path = usePathname(), router = useRouter(), here = (h: string) => (h === '/' ? path === '/' : path.startsWith(h)) ? 'page' as const : undefined;
  const add = useSheet(), [what, setWhat] = useState<Add>('menu'), more = useSheet(), paint = useBoard(), [find, setFind] = useState(false), [quiet, setQuiet] = useState(false), [, start] = useTransition();
  const open = (w: Add) => { setWhat(w); add.show(); }, plan = tasks.filter(t => !t.late), atDay = path === '/' || path.startsWith('/missions'), choices = (locked ? tasks : []).filter(t => t.status !== 'completed' || t.level === 'none' || t.level === 'self_reported').sort((a, b) => Number(!!b.running_since) - Number(!!a.running_since) || a.priority - b.priority);
  useEffect(() => { const t = setTimeout(() => setQuiet(true), 1500); return () => clearTimeout(t); }, []); // then the search menu is fetched, so it opens at once
  useEffect(() => { // from a long press on the app icon of a phone
    const p = new URLSearchParams(location.search), w = p.get('add'); if (w !== 'prove' && w !== 'slip' && w !== 'task') return;
    p.delete('add'); history.replaceState(history.state, '', location.pathname + (p.size ? `?${p}` : '')); open(w);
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
  const adds: [Add, IconName, string, string, string][] = [['prove', 'camera', 'Prove something', 'A photo, a file, a link or your own words', 'P'], ['task', 'plus', locked ? 'Add an unplanned task' : 'Plan a task', locked ? 'Recorded, but not part of today’s score' : 'For today’s plan', 'T'], ['slip', 'leak', 'Log a distraction', 'Or a break you planned', 'D']];
  return <>
    <a href="#content" className="btn btn-now fixed top-3 left-3 z-[95] -translate-y-24 focus:translate-y-0">Skip to the page</a>
    <header className="sticky top-0 z-40 hidden bg-board lg:block">
      <div className="mx-auto flex h-17 max-w-[1240px] items-center gap-5 px-8 xl:px-10"><Logo />
        <nav aria-label="Main" className="flex">{PAGES.slice(0, 6).map(([h, l, s]) => <Link key={h} href={h} aria-current={here(h)} className="rounded-md px-2.5 py-2 font-medium whitespace-nowrap text-soft hover:text-chalk aria-[current]:font-semibold aria-[current]:text-chalk xl:px-3"><span className="max-xl:hidden">{l}</span><span className="xl:hidden" aria-hidden={l !== s}>{s}</span></Link>)}</nav>
        <div className="ml-auto flex items-center gap-1">{running && !atDay && <RunningPill t={running} compact />}
          <button type="button" className="btn btn-text btn-sm !gap-2.5 whitespace-nowrap" onClick={() => setFind(true)}><Icon name="search" size={18} />Search<Key>Ctrl K</Key></button>
          <More label="Add" trigger={<Icon name="plus" size={22} />} items={adds.map(([w, icon, label]) => ({ icon, label, onSelect: () => open(w) }))} />
          <More label="Your account" className="ml-1 grid size-9 place-items-center rounded-md border-[1.5px] border-faint font-semibold hover:border-chalk" trigger={name.slice(0, 1).toUpperCase() || 'P'} items={[{ label: 'Settings', icon: 'settings', href: '/settings' }, ...(Object.keys(BOARDS) as Board[]).filter(b => b !== board).map(b => ({ label: `Use the ${BOARDS[b].name.toLowerCase()}`, icon: 'board' as const, onSelect: () => paint(b) })), { label: 'Sign out', icon: 'out', onSelect: () => start(() => leave()) }]} /></div></div>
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
      <button type="button" className="btn btn-text mt-3 -ml-2.5" onClick={() => start(() => leave())}><Icon name="out" size={18} />Sign out</button></Sheet>

    <Sheet open={add.open} hide={add.hide} title={what === 'menu' ? 'Add' : what === 'prove' ? 'Add evidence' : what === 'task' ? (locked ? 'Add an unplanned task' : 'Plan a task') : 'Where did the time go?'}>
      {what === 'menu' ? <div className="grid gap-1.5">{adds.map(([w, icon, label, hint]) => <button key={w} type="button" className="btn !grid w-full grid-cols-[24px_minmax(0,1fr)] !justify-normal gap-x-4 !border-line !px-4 !py-3.5 text-left" onClick={() => setWhat(w)}><Icon name={icon} size={22} className="text-soft" /><span className="text-lg">{label}<span className="block text-sm font-normal text-soft">{hint}</span></span></button>)}</div>
        : what === 'prove' ? <Prove choices={choices} close={add.hide} /> : what === 'slip' ? <Slip date={date} tasks={tasks} known={known} close={add.hide} />
        : closed ? <p className="text-soft">Today is closed, so nothing can be added to it. <Link href="/missions?date=next" className="link" onClick={add.drop} replace>Plan tomorrow</Link> instead.</p> : <Compose date={date} goals={goals} locked={locked} room={room} hasMain={tasks.some(t => t.is_main)} done={add.hide} />}
    </Sheet>
    {(quiet || find) && <Palette open={find} close={() => setFind(false)} go={h => { setFind(false); router.push(h); }} add={w => { setFind(false); open(w); }} adds={adds} paint={b => { setFind(false); paint(b); }} board={board} review={locked && !closed} />}
  </>;
  function tab([h, , s, icon]: typeof PAGES[number]) { return <Link key={h} href={h} aria-current={here(h)} className="grid content-center justify-items-center gap-1 text-[13px] leading-none text-soft aria-[current]:font-semibold aria-[current]:text-chalk"><Icon name={icon} size={22} />{s}</Link>; }
}
