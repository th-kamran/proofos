'use client';
import { useEffect, useState } from 'react';
import { AlertDialog } from '@base-ui/react/alert-dialog';
import type { AskProps } from './overlay.tsx';
export function AskView({ open, close, question, children }: AskProps) {
  const [shown, setShown] = useState(false); useEffect(() => setShown(open), [open]);
  return <AlertDialog.Root open={shown} onOpenChange={o => { if (!o) close(); }}><AlertDialog.Portal>
    <AlertDialog.Backdrop className="sheet-back !z-[79]" /><AlertDialog.Popup className="ask"><AlertDialog.Title className="text-lg leading-snug font-semibold [font-stretch:100%]">{question}</AlertDialog.Title>{children}</AlertDialog.Popup>
  </AlertDialog.Portal></AlertDialog.Root>;
}
