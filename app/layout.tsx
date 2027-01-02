import type { Metadata, Viewport } from 'next';
import { Anek_Devanagari } from 'next/font/google';
import localFont from 'next/font/local';
import { boardNow } from '@/lib/board.ts';
import { BOARDS } from '@/lib/labels.ts';
import './globals.css';
// One family drawn for both English and Nepali. The Nepali part is only downloaded when a page contains Nepali text.
// The Latin part is trimmed to the weights and widths in use, which makes it a third smaller. See app/fonts/OFL.txt.
const latin = localFont({ src: './fonts/anek-latin.woff2', weight: '300 700', style: 'normal', declarations: [{ prop: 'font-stretch', value: '80% 100%' }], variable: '--font-anek', display: 'swap' });
const nepali = Anek_Devanagari({ subsets: ['devanagari'], axes: ['wdth'], variable: '--font-anek-deva', display: 'swap', preload: false });
export const metadata: Metadata = { title: { default: 'ProofOS', template: '%s | ProofOS' }, description: 'Plan the day, attach the evidence, review it at night.', robots: { index: false, follow: false } };
export const generateViewport = async (): Promise<Viewport> => ({ themeColor: BOARDS[await boardNow()].color, width: 'device-width', initialScale: 1, viewportFit: 'cover', interactiveWidget: 'resizes-content' });
export default async function Root({ children }: { children: React.ReactNode }) {
  return <html lang="en" data-board={await boardNow()} className={`${latin.variable} ${nepali.variable}`}><body>{children}</body></html>;
}
