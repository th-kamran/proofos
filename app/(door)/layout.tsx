import { redirect } from 'next/navigation';
import { after } from 'next/server';
import { Block } from '@/components/ui.tsx';
import { q } from '@/lib/db.ts';
import { neonOn } from '@/lib/neon.ts';
import { currentUser } from '@/lib/session.ts';
import { Enter } from './enter.tsx';
export const dynamic = 'force-dynamic';
/** The way in. The form belongs to the frame around both pages, so an email typed to sign in is still there when you create an account instead. */
export default async function Door({ children }: { children: React.ReactNode }) {
  if (await currentUser()) redirect('/');
  after(() => q('select 1').catch(() => {})); // a free database sleeps when nobody uses it. This wakes it while the form is filled in, and the page does not wait for it
  return <main data-door className="grid min-h-dvh lg:grid-cols-[minmax(0,7fr)_minmax(0,5fr)]">
    <section className="flex flex-col gap-8 px-5 pt-[calc(24px+env(safe-area-inset-top,0px))] pb-8 sm:px-10 lg:justify-between lg:gap-12 lg:px-16 lg:py-14">
      <p className="flex items-center gap-2.5 text-[22px] leading-none font-bold [font-stretch:84%]"><Block state="verified" size={20} />ProofOS</p>
      <h1 className="max-w-[11ch] !text-[clamp(3.1rem,8.6vw,7.4rem)] !leading-[.86]">A plan is not progress. Proof is.</h1>
      <ol className="draw grid grid-cols-3 gap-2.5 sm:gap-5">{([['planned', 'Planned', 'You said you would.'], ['completed', 'Claimed', 'You say you did.'], ['verified', 'Verified', 'You can show it.']] as const).map(([s, t, d]) => <li key={s} className="grid content-start gap-2.5"><Block state={s} size={0} className="h-16 sm:h-24 lg:h-32" /><p className="leading-snug"><strong className="block text-lg font-semibold">{t}</strong><span className="text-soft max-sm:text-sm">{d}</span></p></li>)}</ol>
    </section>
    <section className="grid content-start bg-sink px-5 pt-8 pb-[calc(40px+env(safe-area-inset-bottom,0px))] sm:px-10 lg:content-center lg:px-14 lg:py-14"><Enter code={!!process.env.SIGNUP_CODE} mail={neonOn()} />{children}</section>
  </main>;
}
