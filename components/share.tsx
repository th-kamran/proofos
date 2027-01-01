'use client';
import { useEffect, useRef, useState } from 'react';
import { Check, Field, toast } from './form.tsx';
import { Icon } from './icons.tsx';
import { Dialog, useDesk } from './overlay.tsx';
import { Block } from './ui.tsx';
import { paint, SIZES, WIDTH, type Look, type Size } from '@/lib/picture.ts';
import { BOARDS, type Board } from '@/lib/labels.ts';
import type { Pictures } from '@/lib/share.ts';

type Kind = 'year' | 'month' | 'day';
const KINDS: Record<Kind, string> = { year: 'Year', month: 'Month', day: 'Day' }, FORMATS: Record<Size, string> = { story: 'Story', post: 'Post' }, KEEP = 'proofos-line';
export const Share = ({ pictures, board, className = 'btn btn-sm' }: { pictures: Pictures; board: Board; className?: string }) => <Dialog label={<><Icon name="share" size={18} />Share</>} title="Share a picture" className={className}>{() => <Studio pictures={pictures} board={board} />}</Dialog>;

function Studio({ pictures, board }: { pictures: Pictures; board: Board }) {
  const [chosen, setKind] = useState<Kind>('year'), [size, setSize] = useState<Size>('story'), [look, setLook] = useState(board), [line, setLine] = useState(''), [names, setNames] = useState(false), [file, setFile] = useState<File>(), [direct, setDirect] = useState(false);
  const canvas = useRef<HTMLCanvasElement>(null), colours = useRef<HTMLSpanElement>(null), drawn = useRef(false), kind = pictures[chosen] ? chosen : 'year', pic = pictures[kind]!, desk = useDesk();
  useEffect(() => { try { setLine(localStorage.getItem(KEEP) ?? ''); } catch { /* private window */ } }, []);
  useEffect(() => { // The file is made ahead of time, because a phone only opens its share menu right after a tap.
    let live = true; setFile(undefined);
    const t = setTimeout(async () => {
      const c = canvas.current!, css = getComputedStyle(colours.current!), root = getComputedStyle(document.documentElement), font = [root.getPropertyValue('--font-anek'), root.getPropertyValue('--font-anek-deva'), 'sans-serif'].filter(Boolean).join(', ');
      const shown = pic.kind === 'day' ? { ...pic, tasks: pictures.day!.tasks.map(t => ({ ...t, text: names ? t.name : t.text })) } : pic;
      await Promise.all([`700 100px ${font}`, `440 40px ${font}`, `640 50px ${font}`].map(f => document.fonts.load(f, `Aa1${line}${shown.kind === 'day' ? shown.tasks.map(t => t.text).join('') : ''}`).catch(() => []))); if (!live) return;
      paint(c.getContext('2d')!, shown, size, Object.fromEntries((['board', 'raise', 'line', 'faint', 'soft', 'chalk', 'now'] as const).map(k => [k, css.getPropertyValue(`--${k}`).trim()])) as Look, font, line.trim()); drawn.current = true;
      c.toBlob(b => { if (!live || !b) return; const f = new File([b], `${kind === 'month' ? `month-${pictures.date.slice(0, 7)}` : `${kind}-${kind === 'day' ? pictures.dayDate : pictures.date}`}.png`, { type: 'image/png' }); setFile(f); setDirect(!!navigator.canShare?.({ files: [f] })); }, 'image/png');
    }, drawn.current ? 90 : 0);
    return () => { live = false; clearTimeout(t); };
  }, [pictures, pic, kind, size, look, line, names]);
  const share = async () => { if (!file) return; try { await navigator.share({ files: [file] }); } catch (e) { if ((e as Error).name !== 'AbortError') toast('The share menu did not open. Save the picture instead.'); } };
  const save = () => { if (!file) return; const a = document.createElement('a'), url = URL.createObjectURL(file); a.href = url; a.download = file.name; a.click(); setTimeout(() => URL.revokeObjectURL(url), 10_000); };
  const row = <T extends string>(name: string, all: [T, string][], now: T, set: (x: T) => void) => <div role="radiogroup" aria-label={name} className="seg !grid flex-1" style={{ gridTemplateColumns: `repeat(${all.length}, minmax(0, 1fr))` }}>{all.map(([k, l]) => <button key={k} type="button" role="radio" aria-checked={k === now} data-pressed={k === now || undefined} onClick={() => set(k)}>{l}</button>)}</div>;
  return <div className="grid gap-5">
    <span ref={colours} data-board={look} hidden />
    <div className="grid place-items-center rounded-xl bg-sink p-4"><canvas ref={canvas} width={WIDTH} height={SIZES[size]} role="img" aria-label={`Preview: ${pic.title}${pic.figures.map(f => `, ${f.value} ${f.label}`).join('')}`} className="h-[min(42dvh,440px)] w-auto max-w-full rounded-[3px]" /></div>
    <div className="grid gap-2.5">{row('What', (Object.keys(KINDS) as Kind[]).filter(k => pictures[k]).map(k => [k, KINDS[k]]), kind, setKind)}
      <div className="flex gap-4">{row('Format', (Object.keys(FORMATS) as Size[]).map(k => [k, FORMATS[k]]), size, setSize)}
        <div role="radiogroup" aria-label="Board" className="flex flex-none gap-1.5">{(Object.keys(BOARDS) as Board[]).map(b => <button key={b} type="button" role="radio" aria-checked={b === look} aria-label={BOARDS[b].name} data-board={b} onClick={() => setLook(b)} className={`grid size-11 place-items-center rounded-lg border-2 bg-board ${b === look ? 'border-chalk' : 'border-line'}`}><Block state={b === look ? 'verified' : 'completed'} size={18} /></button>)}</div></div></div>
    {kind !== 'day' && <Field label="Your own line" hint="Optional. Your @name, or what the year is about."><input className="field" maxLength={48} value={line} autoComplete="off" onChange={e => { setLine(e.target.value); try { localStorage.setItem(KEEP, e.target.value); } catch { /* private window */ } }} /></Field>}
    {kind === 'day' && <Check label="Show the names of the tasks" hint="Without it, people only see the area, like Academics." checked={names} onChange={e => setNames(e.target.checked)} />}
    <div className="sheet-foot">{direct && !desk ? <><button type="button" className="btn btn-now flex-1" aria-disabled={!file} onClick={share}><Icon name="share" size={18} />Share</button><button type="button" className="btn" aria-disabled={!file} onClick={save}><Icon name="download" size={18} />Save</button></>
      : <><button type="button" className="btn btn-now flex-1" aria-disabled={!file} onClick={save}><Icon name="download" size={18} />Save the picture</button>{direct && <button type="button" className="btn" aria-disabled={!file} onClick={share}><Icon name="share" size={18} />Share</button>}</>}
      <p className="w-full text-sm text-soft">{direct && !desk ? 'Choose Instagram in the menu that opens, for a story or a post.' : 'Then upload it to Instagram. On your phone, this page can send it there directly.'}</p></div>
  </div>;
}
