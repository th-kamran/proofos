import type { Metadata, Viewport } from 'next';
import { Anek_Devanagari, Anek_Latin } from 'next/font/google';
import { boardNow } from '@/lib/board.ts';
import { BOARDS } from '@/lib/labels.ts';
import './globals.css';
// One family drawn for both English and Nepali. The Nepali part is only downloaded when a page contains Nepali text.
const latin = Anek_Latin({ subsets: ['latin'], axes: ['wdth'], variable: '--font-anek', display: 'swap' });
const nepali = Anek_Devanagari({ subsets: ['devanagari'], axes: ['wdth'], variable: '--font-anek-deva', display: 'swap', preload: false });
export const metadata: Metadata = { title: { default: 'ProofOS', template: '%s | ProofOS' }, description: 'Plan it, do it, prove it.', robots: { index: false, follow: false } };
export const generateViewport = async (): Promise<Viewport> => ({ themeColor: BOARDS[await boardNow()].color, width: 'device-width', initialScale: 1, viewportFit: 'cover', interactiveWidget: 'resizes-content' });
export default async function Root({ children }: { children: React.ReactNode }) {
  return <html lang="en" data-board={await boardNow()} className={`${latin.variable} ${nepali.variable}`}><body>{children}</body></html>;
}
