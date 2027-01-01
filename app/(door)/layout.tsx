import { redirect } from 'next/navigation';
import { after } from 'next/server';
import { Block } from '@/components/ui.tsx';
import { YearMap } from '@/components/year.tsx';
import { consistency } from '@/lib/consistency.ts';
import { dayNumber, nice, today } from '@/lib/dates.ts';
import { q } from '@/lib/db.ts';
import { neonOn } from '@/lib/neon.ts';
import { currentUser } from '@/lib/session.ts';
import { Enter } from './enter.tsx';
export const dynamic = 'force-dynamic';
/** The way in. The form belongs to the frame around both pages, so an email typed to sign in is still there when you create an account instead. */
export default async function Door({ children }: { children: React.ReactNode }) {
  if (await currentUser()) redirect('/');
  after(() => q('select 1').catch(() => {})); // a free database sleeps when nobody uses it. This wakes it while the form is filled in, and the page does not wait for it
  const now = today(), year = consistency([], now.slice(0, 4), now, now);
  return <main data-door className="grid min-h-dvh max-lg:grid-rows-[auto_1fr] lg:grid-cols-[minmax(0,7fr)_minmax(0,5fr)]">
    <section className="grid content-between gap-10 px-5 pt-[calc(24px+env(safe-area-inset-top,0px))] pb-7 sm:px-10 lg:px-16 lg:py-14">
      <div className="grid gap-3"><h1 className="flex items-center gap-2.5 !text-[26px] leading-none"><Block state="verified" size={22} /><span translate="no">ProofOS</span></h1><p className="text-lg text-soft">Plan your day, do it, attach the proof.</p></div>
      <div className="grid max-w-[600px] gap-6 max-lg:hidden"><YearMap c={year} plain tall /><p className="text-soft">{nice(now, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })}, day {dayNumber(now)} of {year.days.length}</p></div>
    </section>
    <section className="grid content-start bg-sink px-5 pt-7 pb-[calc(40px+env(safe-area-inset-bottom,0px))] sm:px-10 lg:content-center lg:px-14 lg:py-14"><Enter code={!!process.env.SIGNUP_CODE} mail={neonOn()} />{children}</section>
  </main>;
}
