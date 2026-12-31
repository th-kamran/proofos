import { Nav } from '@/components/nav.tsx';
import { Toaster } from '@/components/form.tsx';
import { requireUser } from '@/lib/session.ts';
export const dynamic = 'force-dynamic';
export default async function Shell({ children }: { children: React.ReactNode }) {
  await requireUser();
  return <div className="flex"><Nav /><main className="mx-auto w-full max-w-[1120px] min-w-0 px-4 pt-7 pb-28 sm:px-8 lg:pt-10 lg:pb-16">{children}</main><Toaster /></div>;
}
