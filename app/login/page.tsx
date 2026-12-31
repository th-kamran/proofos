import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import { Mark } from '@/components/ui.tsx';
import { canSignUpFreely } from '@/lib/auth.ts';
import { currentUser } from '@/lib/session.ts';
import { Enter } from './enter.tsx';
export const metadata: Metadata = { title: 'Sign in' };
export const dynamic = 'force-dynamic';
export default async function Login() {
  if (await currentUser()) redirect('/');
  const first = await canSignUpFreely();
  return <main className="mx-auto grid min-h-dvh max-w-[1000px] items-center gap-x-20 gap-y-10 px-5 py-10 lg:grid-cols-2">
    <div className="grid gap-8">
      <p className="flex items-center gap-2.5 text-lg font-bold [font-stretch:115%]"><Mark state="verified" />ProofOS</p>
      <h1 className="text-[clamp(28px,3.6vw,36px)]"><span className="block">A plan is not progress.</span><span className="block">A checkbox is not proof.</span></h1>
      <ol className="grid gap-4">{([['planned', 'Planned', 'You committed to doing it.'], ['completed', 'Completed', 'You claim that you did it.'], ['verified', 'Verified', 'You submitted evidence of it.']] as const).map(([s, t, d]) => <li key={s} className="flex items-center gap-4"><Mark state={s} size={40} /><p><strong className="block">{t}</strong><span className="text-muted">{d}</span></p></li>)}</ol>
    </div>
    <Enter first={first} code={!!process.env.SIGNUP_CODE} />
  </main>;
}
