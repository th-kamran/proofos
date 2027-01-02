import type { Metadata } from 'next';
import { SettingsList } from './list.tsx';
import { boardNow } from '@/lib/board.ts';
import { niceBS } from '@/lib/bs.ts';
import { today } from '@/lib/dates.ts';
import { SPACE, spaceUsed } from '@/lib/limits.ts';
import { neonOn } from '@/lib/neon.ts';
import { capacityOf, weightsOf } from '@/lib/ops.ts';
import { partners } from '@/lib/partner.ts';
import { daysOff, routines } from '@/lib/plan.ts';
import { publicKey } from '@/lib/push.ts';
import { reminders } from '@/lib/remind.ts';
import { requireUser } from '@/lib/session.ts';
export const metadata: Metadata = { title: 'Settings' };
export default async function Settings() {
  const u = await requireUser(), [board, again, times, key, people, used] = await Promise.all([boardNow(), routines(u.id), reminders(u.id), publicKey(), partners(u.id), spaceUsed(u.id)]);
  return <div className="grid gap-10"><h1>Settings</h1><SettingsList name={u.name} email={u.email} board={board} weights={weightsOf(u.settings)} capacity={capacityOf(u.settings)} bs={u.settings?.bs !== false} date={niceBS(today())} off={daysOff(u.settings)}
    again={again.map(r => ({ id: r.id, title: r.title, days: r.days, est_minutes: r.est_minutes, scheduled_time: r.scheduled_time }))} times={times} publicKey={key} people={people.map(x => ({ id: x.id, name: x.name, files: x.files, areas: x.areas, seen_at: x.seen_at && new Date(x.seen_at).toISOString() }))} mail={neonOn()} moved={u.in_neon} confirmed={u.email_confirmed} used={used} space={SPACE} /></div>;
}
