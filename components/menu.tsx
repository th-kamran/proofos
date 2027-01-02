'use client';
import Link from 'next/link';
import { Menu } from '@base-ui/react/menu';
import { Icon } from './icons.tsx';
import type { MenuProps } from './overlay.tsx';
/** Opens by itself the first time, because it was fetched by the tap that asked for it. */
export function MenuView({ items, label, trigger, className, align = 'end', side }: MenuProps) {
  return <Menu.Root defaultOpen><Menu.Trigger className={className} aria-label={label}>{trigger ?? <Icon name="more" />}</Menu.Trigger><Menu.Portal><Menu.Positioner sideOffset={6} align={align} side={side} className="z-[70]"><Menu.Popup className="pop">
    {items.map(i => i && (i.href ? <Menu.LinkItem key={i.label} className="pop-item" render={<Link href={i.href} />} closeOnClick>{i.icon && <Icon name={i.icon} className="text-soft" />}{i.label}</Menu.LinkItem>
      : <Menu.Item key={i.label} className={`pop-item ${i.danger ? 'text-bad' : ''}`} onClick={i.onSelect}>{i.icon && <Icon name={i.icon} className={i.danger ? '' : 'text-soft'} />}{i.label}</Menu.Item>))}
  </Menu.Popup></Menu.Positioner></Menu.Portal></Menu.Root>;
}
