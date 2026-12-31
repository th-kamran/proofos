import { Toaster } from '@/components/form.tsx';
import { requireUser } from '@/lib/session.ts';
export const dynamic = 'force-dynamic';
/** The drawing board takes the whole screen, so it sits outside the main navigation. */
export default async function BoardShell({ children }: { children: React.ReactNode }) { await requireUser(); return <>{children}<Toaster /></>; }
