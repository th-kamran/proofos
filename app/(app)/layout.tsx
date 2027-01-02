import { Device } from '@/components/device.tsx';
import { Shell } from '@/components/shell.tsx';
import { Toaster } from '@/components/form.tsx';
import { boardNow } from '@/lib/board.ts';
import { today } from '@/lib/dates.ts';
import { runningTask } from '@/lib/ops.ts';
import { getShell } from '@/lib/queries.ts';
import { requireUser } from '@/lib/session.ts';
import { goalOptions, taskView } from '@/lib/view.ts';
export const dynamic = 'force-dynamic';
export default async function AppShell({ children }: { children: React.ReactNode }) {
  const u = await requireUser(), date = today(), [{ day, tasks, goals, known }, running, board] = await Promise.all([getShell(u.id, date), runningTask(u.id), boardNow()]);
  return <><Device /><Shell name={u.name} board={board} date={date} tasks={tasks.map(t => taskView(t, goals))} running={running ? taskView(running, goals) : null} locked={!!day.committed_at} closed={!!day.closed_at} goals={goalOptions(goals)} known={known} />
    <main id="content" className="mx-auto w-full max-w-[1240px] px-4 pt-[calc(26px+env(safe-area-inset-top,0px))] pb-36 sm:px-8 lg:pt-10 lg:pb-24 xl:px-10">{children}</main><Toaster /></>;
}
