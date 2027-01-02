import type { Metadata } from 'next';
import Link from 'next/link';
import type { ReactNode } from 'react';
import { Block } from '@/components/ui.tsx';
import { coachReady } from '@/lib/coach.ts';
import { SPACE, UPLOADS } from '@/lib/limits.ts';
import { neonOn } from '@/lib/neon.ts';
export const metadata: Metadata = { title: 'Privacy' };
export const dynamic = 'force-dynamic'; // it says what is true for this site, which its settings decide
const Part = ({ title, children }: { title: string; children: ReactNode }) => <section className="grid gap-2.5"><h2>{title}</h2><div className="grid gap-2.5 text-soft [&_strong]:font-semibold [&_strong]:text-chalk">{children}</div></section>;
export default function Privacy() {
  return <main id="content" className="mx-auto grid w-full max-w-[720px] gap-10 px-4 pt-[calc(26px+env(safe-area-inset-top,0px))] pb-20 sm:px-8 sm:pt-12">
    <Link href="/" className="flex items-center gap-2.5 justify-self-start text-[19px] leading-none font-bold [font-stretch:84%]"><Block state="verified" size={17} /><span translate="no">ProofOS</span></Link>
    <h1>Privacy</h1>
    <Part title="What is stored"><p>What you enter: your name and email, goals, plans, tasks, times, reviews, sleep, distractions, exams, and the photos, files, links and texts you add as proof.</p><p>Photos are made smaller on your device before they are sent. That also removes hidden details such as the place where they were taken.</p><p>There are no advertisements, no trackers and no statistics about you for anyone else.</p></Part>
    <Part title="Where"><p>In a database and a private file store in Singapore, run by Neon. The site itself runs at Vercel, also in Singapore.{neonOn() && ' Your email address and password are kept by Neon Auth. This site never stores the password.'}</p><p>A copy of the records is made every night. Daily copies are kept for two weeks, and the first copy of each month for a year.</p></Part>
    <Part title="Who can see it"><p><strong>You.</strong> Other people with an account here see nothing of yours.</p><p><strong>A proof partner,</strong> if you make a private link for one. They see the tasks and proof of the last 7 days in the areas you choose, and nothing else. You can take the link back at any time.</p><p><strong>The person who runs this site</strong> can technically open the database, as with any website. If that is not all right for you, do not store private things here, or run a copy of ProofOS of your own.</p></Part>
    <Part title="What leaves this site"><p><strong>Reminders</strong> travel through the notification service of your browser, such as Google’s on Android. They are encrypted, so only your device can read them.</p>{coachReady() && <p><strong>The AI coach</strong> sends the records of the period you ask about to Anthropic, and only when you press one of its buttons. Photos, files and goal boards are never sent.</p>}<p><strong>Pictures you share</strong> are drawn on your device. They go where you send them.</p></Part>
    <Part title="On your device"><p>One cookie keeps you signed in, and one remembers the colour of the board. The last copy of the main pages is kept so that they open without a connection, together with anything that has not been sent yet. Signing out removes these copies and ends the sign-in. Only the colour stays.</p></Part>
    <Part title="Limits"><p>Each person has {Math.round(SPACE / 1_048_576)} MB for photos and files and can add {UPLOADS} a day, because everyone shares the same space. Nothing is ever deleted to make room.</p></Part>
    <Part title="Your rights"><p>In Settings you can download all records as one file, and delete your account with everything in it at once.{neonOn() && ' Only the sign-in itself, your email address at Neon Auth, has to be removed by the person who runs this site.'}</p><p>Questions go to whoever gave you the address of this site.</p></Part>
  </main>;
}
