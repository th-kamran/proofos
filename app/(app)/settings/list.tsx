'use client';
import { useEffect, useState, type ReactNode } from 'react';
import Link from 'next/link';
import { BoardPick } from '@/components/board-pick.tsx';
import { Install, SignOut, useInstall } from '@/components/device.tsx';
import { Dialog, Do, Form, run, Submit } from '@/components/form.tsx';
import { Icon } from '@/components/icons.tsx';
import { Partners, type PartnerView } from '@/components/partners.tsx';
import { Reminders } from '@/components/reminders.tsx';
import { WeeklyOff } from '@/components/rest.tsx';
import { Block, Facts } from '@/components/ui.tsx';
import { Account, DeleteAccount } from './account.tsx';
import { Capacity, WeightSliders } from './weights.tsx';
import { BOARDS, type Board } from '@/lib/labels.ts';
import { mins, weekdaysOf } from '@/lib/dates.ts';
import { WEIGHT_LABELS, type Weights } from '@/lib/score.ts';
import type { Kind } from '@/lib/remind.ts';

export type SettingsProps = { name: string; email: string; board: Board; weights: Weights; capacity: number; bs: boolean; date: string; off: number[]; again: { id: string; title: string; days: number; est_minutes: number; scheduled_time: string | null }[]; times: Partial<Record<Kind, string | null>>; publicKey: string; people: PartnerView[]; mail: boolean; moved: boolean; confirmed: boolean; used: number; space: number };
const size = (n: number) => n < 1_048_576 ? `${Math.ceil(n / 1024)} KB` : `${(n / 1_048_576).toFixed(n < 10_485_760 ? 1 : 0)} MB`;
const LINE = 'flex min-h-14 w-full items-center gap-3 rounded-md py-2 text-left hover:bg-raise active:bg-raise max-sm:-mx-2 max-sm:w-[calc(100%+1rem)] max-sm:px-2 sm:-mx-3 sm:w-[calc(100%+1.5rem)] sm:px-3';
const inside = (name: string, now?: ReactNode) => <><span className="flex-none font-medium">{name}</span><span className="ml-auto min-w-0 truncate text-right text-soft">{now}</span><Icon name="right" size={16} className="text-soft" /></>;
/** One setting: its name, how it stands, and a panel to change it. */
const Line = ({ name, now, title, children }: { name: string; now?: ReactNode; title?: string; children: (close: () => void) => ReactNode }) => <Dialog label={inside(name, now)} title={title ?? name} className={LINE}>{children}</Dialog>;
const Group = ({ name, children }: { name: string; children: ReactNode }) => <section><h2 className="mb-1">{name}</h2><div className="rows">{children}</div></section>;
const Save = ({ children, close, label = 'Save' }: { children: ReactNode; close: () => void; label?: string }) => <Form op="saveSettings" onDone={close} className="grid gap-5">{children}<div className="sheet-foot"><Submit className="btn btn-now flex-1" busy="Saving">{label}</Submit></div></Form>;

export function SettingsList(p: SettingsProps) {
  const times = [p.times.plan, p.times.review, 'task' in p.times && 'task starts'].filter(Boolean).join(', '), top = (Object.entries(p.weights) as [keyof Weights, number][]).sort((a, b) => b[1] - a[1])[0], sum = Object.values(p.weights).reduce((a, b) => a + b, 0) || 1;
  return <div className="grid max-w-[720px] gap-11">
    <Group name="Every day">
      <Line name="Reminders" now={times || 'Off'}>{() => <Reminders times={p.times} publicKey={p.publicKey} />}</Line>
      <Line name="Proof partner" now={p.people.map(x => x.name).join(', ') || 'Nobody'}>{() => <Partners list={p.people} me={p.name} />}</Line>
      <Line name="Days off" now={p.off.length ? weekdaysOf(p.off.reduce((a, d) => a | 1 << d, 0)) : 'None'}>{close => <div className="grid gap-4"><p className="text-soft">Weekdays you never plan on, such as Saturday. They neither count nor end your days in a row. A single day off is declared on the day itself.</p><WeeklyOff days={p.off} done={close} /></div>}</Line>
      <Line name="Repeating tasks" now={p.again.length || 'None'}>{() => p.again.length ? <ul className="rows">{p.again.map(r => <li key={r.id} className="flex items-center justify-between gap-4 py-2.5"><div className="min-w-0"><p className="font-medium">{r.title}</p><Facts items={[weekdaysOf(r.days), mins(r.est_minutes), r.scheduled_time]} /></div><Do op="stopRoutine" values={{ id: r.id }} className="btn btn-sm flex-none" busy="Stopping">Stop</Do></li>)}</ul> : <p className="text-soft">None yet. Open any task and choose “Repeat this task” to have it planned for you.</p>}</Line>
      <Line name="Most work in one day" now={mins(p.capacity)}>{close => <Save close={close}><Capacity value={p.capacity} /></Save>}</Line>
      <Line name="What the score is made of" now={`${WEIGHT_LABELS[top[0]]} ${Math.round(top[1] / sum * 100)}%`}>{close => <Save close={close}><p className="text-soft">When exams are close, raise Academic execution. Days you already closed keep the score they were given.</p><WeightSliders weights={p.weights} /></Save>}</Line>
    </Group>
    <Group name="Look">
      <Line name="Board" now={BOARDS[p.board].name}>{() => <div className="grid gap-4"><p className="text-soft">Only for this device. The whiteboard is easier to read in bright daylight.</p><BoardPick board={p.board} /></div>}</Line>
      {p.date && <label className={`${LINE} cursor-pointer`}><span className="flex-none font-medium">Nepali date</span><span className="ml-auto min-w-0 truncate text-right text-soft">{p.bs ? p.date : 'Hidden'}</span><input type="checkbox" className="tick" checked={p.bs} onChange={e => void run('saveSettings', { calendar: '1', bs: e.target.checked ? 'on' : '' })} /></label>}
      <Line name="Your name" now={p.name}>{close => <Save close={close}><label className="label">Name<input name="name" className="field" required maxLength={60} defaultValue={p.name} autoComplete="name" /></label></Save>}</Line>
    </Group>
    <Group name="Account">
      <Line name="Email and password" now={p.email}>{() => <Account email={p.email} mail={p.mail} moved={p.moved} confirmed={p.confirmed} />}</Line>
      <OnHome />
      <Line name="Space for photos and files" now={`${size(p.used)} of ${size(p.space)}`}>{() => <div className="grid gap-4"><Block state="running" size={0} fill={p.used / p.space} className="h-6" /><p>{size(p.used)} used, {size(Math.max(0, p.space - p.used))} left.</p><p className="text-soft">Photos are made smaller before they are sent, so there is room for about {Math.round(p.space / 450_000 / 50) * 50} of them. When it is full, delete some in the vault or prove work with a link. Nothing is ever deleted for you.</p></div>}</Line>
      <a href="/api/export" download className={LINE}>{inside('Download my records', 'One JSON file')}</a>
      <Link href="/privacy" className={LINE}>{inside('Privacy', 'What is stored, and who sees it')}</Link>
      <Line name="Delete my account">{() => <DeleteAccount mail={p.mail} />}</Line>
      <SignOut className={LINE}><span className="font-medium">Sign out on this device</span><Icon name="out" size={18} className="ml-auto text-soft" /></SignOut>
    </Group>
  </div>;
}
/** A place on the home screen: with one tap where the browser offers it, with the steps where it does not. */
function OnHome() {
  const can = useInstall(), [there, setThere] = useState(true); useEffect(() => setThere(matchMedia('(display-mode: standalone)').matches), []);
  if (there) return null;
  return can ? <Install className={LINE}>{inside('Install on this device')}</Install> : <Line name="Install on this device">{() => <dl className="grid gap-4"><div><dt className="font-semibold">Android, in Chrome</dt><dd className="text-soft">Open the menu with the three dots, tap Add to Home screen, then Install.</dd></div><div><dt className="font-semibold">iPhone, in Safari</dt><dd className="text-soft">Tap the Share button, then Add to Home Screen.</dd></div><div><dt className="font-semibold">Computer, in Chrome or Edge</dt><dd className="text-soft">Click the install icon at the right end of the address bar.</dd></div></dl>}</Line>;
}
