'use client';
import { useEffect, useState } from 'react';
import { Dialog as Full } from '@base-ui/react/dialog';
import { Command } from 'cmdk';
import { Icon, type IconName } from './icons.tsx';
import { Key, PAGES, type Add } from './pages.tsx';
import { BOARDS, LEVEL_NAME, type Board } from '@/lib/labels.ts';
import { nice } from '@/lib/dates.ts';

type Found = { tasks: { id: string; title: string; date: string }[]; goals: { id: string; title: string; level: keyof typeof LEVEL_NAME }[]; evidence: { id: string; code: string; description: string; date: string }[] };
/** Everything in reach of the keyboard. Opens without motion, because it is used many times a day. */
export function Palette({ open, close, go, add, adds, paint, board, review }: { open: boolean; close: () => void; go: (h: string) => void; add: (w: Add) => void; adds: [Add, IconName, string, string, string][]; paint: (b: Board) => void; board: Board; review: boolean }) {
  const [words, setWords] = useState(''), [found, setFound] = useState<Found | null>(null), asked = words.trim().length > 1;
  useEffect(() => { if (!open) setWords(''); }, [open]); // every search starts empty
  useEffect(() => {
    if (!open || !asked) { setFound(null); return; }
    const stop = new AbortController(), t = setTimeout(() => fetch(`/api/find?q=${encodeURIComponent(words)}`, { signal: stop.signal }).then(r => r.ok ? r.json() : null).then(setFound).catch(() => {}), 140);
    return () => { clearTimeout(t); stop.abort(); };
  }, [words, open, asked]);
  const item = 'flex min-h-11 cursor-pointer items-center gap-3.5 rounded-md px-3 py-2 data-[selected=true]:bg-raise', group = '[&_[cmdk-group-heading]]:px-3 [&_[cmdk-group-heading]]:pt-3 [&_[cmdk-group-heading]]:pb-1 [&_[cmdk-group-heading]]:text-sm [&_[cmdk-group-heading]]:text-soft';
  // Words in brackets are not shown. They only help someone who searches for another name.
  const commands: [string, [string, IconName, () => void, string?][]][] = [
    ['Do', [...adds.map(([w, icon, label, , key]) => [label, icon, () => add(w), key] as [string, IconName, () => void, string]), ...(review ? [['Review and close the day', 'check', () => go('/missions/review')] as [string, IconName, () => void]] : []), ['Plan tomorrow', 'tomorrow', () => go('/missions?date=next')]]],
    ['Go to', PAGES.map(([h, l, , icon]) => [l, icon, () => go(h)])],
    ['Board', (Object.keys(BOARDS) as Board[]).filter(b => b !== board).map(b => [`Use the ${BOARDS[b].name.toLowerCase()} (theme ${b === 'white' ? 'light' : 'dark'} colour)`, 'board', () => paint(b)])],
  ], fits = (label: string) => words.toLowerCase().split(/\s+/).every(w => label.toLowerCase().includes(w));
  const date = (d: string) => <span className="ml-auto flex-none text-sm text-soft">{nice(d)}</span>;
  return <Full.Root open={open} onOpenChange={o => { if (!o) close(); }}><Full.Portal><Full.Backdrop className="sheet-back !z-[74] !transition-none" />
    <Full.Popup className="fixed inset-x-3 top-[calc(12px+env(safe-area-inset-top,0px))] z-[75] mx-auto max-w-[620px] overflow-hidden rounded-xl border border-line bg-board shadow-[0_24px_80px_rgb(0_0_0/.42)] outline-0 sm:top-[14dvh]"><Full.Title className="sr-only">Search or do anything</Full.Title>
      <Command label="Search or do anything" loop shouldFilter={false}><div className="flex items-center gap-3 border-b border-line px-4"><Icon name="search" className="text-soft" /><Command.Input value={words} onValueChange={setWords} placeholder="Find a task, a goal or evidence, or type what to do" className="min-h-14 w-full bg-transparent text-lg outline-0" /></div>
        <Command.List className="max-h-[min(56dvh,440px)] overflow-y-auto overscroll-contain p-2"><Command.Empty className="px-3 py-6 text-soft">{asked && !found ? 'Searching…' : 'Nothing matches. Try fewer letters.'}</Command.Empty>
          {commands.map(([name, list]) => { const hits = list.filter(c => fits(c[0])); return hits.length > 0 && <Command.Group key={name} heading={name} className={group}>{hits.map(([label, icon, act, key]) => <Command.Item key={label} value={label} onSelect={act} className={item}><Icon name={icon} className="text-soft" />{label.split(' (')[0]}{key && <span className="ml-auto"><Key>{key}</Key></span>}</Command.Item>)}</Command.Group>; })}
          {found && (found.tasks.length + found.goals.length + found.evidence.length > 0) && <Command.Group heading="Found in your records" className={group}>
            {found.tasks.map(t => <Command.Item key={t.id} value={`task ${t.id}`} onSelect={() => go(`/missions?date=${t.date}&task=${t.id}`)} className={item}><Icon name="missions" className="text-soft" /><span className="truncate">{t.title}</span>{date(t.date)}</Command.Item>)}
            {found.goals.map(g => <Command.Item key={g.id} value={`goal ${g.id}`} onSelect={() => go(`/goals?goal=${g.id}`)} className={item}><Icon name="goals" className="text-soft" /><span className="truncate">{g.title}</span><span className="ml-auto flex-none text-sm text-soft">{LEVEL_NAME[g.level]} goal</span></Command.Item>)}
            {found.evidence.map(e => <Command.Item key={e.id} value={`evidence ${e.id}`} onSelect={() => go(`/evidence?q=${e.code}`)} className={item}><Icon name="vault" className="text-soft" /><span className="truncate">{e.description}</span>{date(e.date)}</Command.Item>)}</Command.Group>}
        </Command.List></Command></Full.Popup></Full.Portal></Full.Root>;
}
