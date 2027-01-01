import type { IconName } from './icons.tsx';
/** Address, name, short name for narrow places, icon. */
export const PAGES: [string, string, string, IconName][] = [['/', 'Dashboard', 'Dashboard', 'overview'], ['/missions', 'Daily Missions', 'Missions', 'missions'], ['/evidence', 'Evidence Vault', 'Vault', 'vault'], ['/goals', 'Goals', 'Goals', 'goals'], ['/analytics', 'Analytics', 'Analytics', 'analytics'], ['/coach', 'Accountability Coach', 'Coach', 'coach'], ['/settings', 'Settings', 'Settings', 'settings']];
export type Add = 'menu' | 'prove' | 'task' | 'slip';
export const Key = ({ children }: { children: string }) => <kbd className="rounded-[4px] border border-line px-1.5 py-0.5 text-[13px] leading-none font-medium text-soft [font-family:inherit]">{children}</kbd>;
