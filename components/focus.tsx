'use client';
import { useEffect } from 'react';
import { Dialog as Full } from '@base-ui/react/dialog';
import { hms, LiveBlock, provable, usePlan, useSeconds } from './day.tsx';
import { Icon } from './icons.tsx';
import { mins } from '@/lib/dates.ts';
import type { TaskView } from '@/lib/view.ts';
/** Only the running task, for working without looking at anything else. Keeps the screen on. */
export function Focus({ t, hide }: { t: TaskView; hide: () => void }) {
  const h = usePlan(), s = useSeconds(t.minutes, !!t.running_since), over = Math.floor(s / 60) - t.est_minutes;
  useEffect(() => {
    let lock: { release: () => Promise<void> } | undefined, gone = false;
    const hold = () => { if (document.visibilityState === 'visible') (navigator as any).wakeLock?.request('screen').then((l: typeof lock) => { if (gone) l?.release(); else lock = l; }).catch(() => {}); };
    hold(); document.addEventListener('visibilitychange', hold); return () => { gone = true; document.removeEventListener('visibilitychange', hold); lock?.release().catch(() => {}); };
  }, []);
  return <Full.Root open onOpenChange={o => { if (!o) hide(); }}><Full.Portal><Full.Popup className="fixed inset-0 z-[70] flex flex-col overflow-y-auto bg-board px-5 pt-[calc(12px+env(safe-area-inset-top,0px))] pb-[calc(24px+env(safe-area-inset-bottom,0px))] outline-0 sm:px-10">
    <div className="flex justify-end"><Full.Close className="btn btn-text"><Icon name="close" size={18} />Leave focus</Full.Close></div>
    <div className="m-auto grid w-full max-w-[860px] justify-items-center gap-7 py-6 text-center">
      <Full.Title className="max-w-[20ch] text-4xl font-semibold [font-stretch:84%]">{t.title}</Full.Title>
      {t.done_definition && <p className="max-w-[44ch] text-lg text-soft">Done when: {t.done_definition}</p>}
      <LiveBlock t={t} size={0} className="!rounded-[4px]" style={{ width: 'min(100%, 460px)', height: 'clamp(88px, 20dvh, 190px)' }} />
      <p role="timer" aria-label={`${Math.floor(s / 60)} minutes worked`} className="text-6xl font-light [font-stretch:84%]">{hms(s)}</p>
      <p className="-mt-4 text-soft">{over > 0 ? `${mins(over)} over the ${mins(t.est_minutes)} you planned` : `of ${mins(t.est_minutes)}`}</p>
      <div className="mt-2 flex flex-wrap justify-center gap-2.5"><button type="button" className="btn btn-now !min-h-13 !px-8 !text-lg" onClick={() => provable(t) ? h.show(t.id, 'prove') : (h.act(t, 'claim'), hide())}>{provable(t) ? 'Prove it' : 'Done'}</button>
        <button type="button" className="btn !min-h-13 !px-6" onClick={() => h.act(t, t.running_since ? 'pause' : 'start')}><Icon name={t.running_since ? 'pause' : 'play'} size={18} />{t.running_since ? 'Pause' : 'Continue'}</button></div>
    </div>
  </Full.Popup></Full.Portal></Full.Root>;
}
