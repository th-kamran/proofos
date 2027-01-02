'use client';
import { useEffect } from 'react';
import { toast, Toaster as Sonner } from 'sonner';
import { useDesk } from './overlay.tsx';
import type { Notice } from './notice.tsx';
const show = (n: Notice) => { if (n.bad) toast.error(n.text); else toast(n.text, n.undo && { id: 'undo', action: { label: 'Undo', onClick: n.undo }, duration: 7000 }); };
/** Messages stay away from the thumb: at the top on a phone, where no buttons are, and at the bottom on a wide screen. */
export function ToasterView({ ready }: { ready: (f: typeof show | null) => void }) {
  const desk = useDesk(); useEffect(() => { ready(show); return () => ready(null); }, [ready]);
  return <Sonner position={desk ? 'bottom-center' : 'top-center'} offset={{ bottom: 28, top: 20 }} mobileOffset={{ top: 'calc(10px + env(safe-area-inset-top, 0px))' }} gap={8} toastOptions={{ unstyled: true, classNames: { toast: 'flex w-full items-center gap-4 rounded-[10px] bg-chalk px-4 py-3 text-board shadow-[0_2px_6px_rgb(0_0_0/.18),0_14px_36px_rgb(0_0_0/.28)]', content: 'flex-1', title: 'text-[15px] leading-snug font-medium', error: '!bg-bad', actionButton: 'flex-none rounded-md px-2 py-1 font-semibold underline underline-offset-4' } }} />;
}
