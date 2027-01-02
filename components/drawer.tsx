'use client';
import { useEffect, useState } from 'react';
import { Drawer } from '@base-ui/react/drawer';
import { Icon } from './icons.tsx';
import { useWide, type SheetProps } from './overlay.tsx';
/** The panel itself. It starts closed and opens a moment later, so the first one slides in like all others. */
export function DrawerView({ open, hide, title, back, children }: SheetProps) {
  const wide = useWide(), [shown, setShown] = useState(false); useEffect(() => setShown(open), [open]);
  return <Drawer.Root open={shown} onOpenChange={o => { if (!o) hide(); }} swipeDirection={wide ? 'right' : 'down'}>
    <Drawer.Portal><Drawer.Backdrop className="sheet-back" /><Drawer.Viewport className="sheet-view"><Drawer.Popup className="sheet">
      <div className="sheet-grip" />
      <div className={`sheet-head ${back ? '!pl-2' : ''}`}>{back && <button type="button" className="icon-btn" aria-label="Back" onClick={back}><Icon name="left" /></button>}<Drawer.Title className="flex-1 truncate">{title}</Drawer.Title><Drawer.Close className="icon-btn" aria-label="Close"><Icon name="close" /></Drawer.Close></div>
      <Drawer.Content className="sheet-body">{children}</Drawer.Content>
    </Drawer.Popup></Drawer.Viewport></Drawer.Portal>
  </Drawer.Root>;
}
