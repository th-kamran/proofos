import type { Metadata, Viewport } from 'next';
import { Archivo } from 'next/font/google';
import './globals.css';
const archivo = Archivo({ subsets: ['latin'], axes: ['wdth'], variable: '--font-archivo', display: 'swap' });
export const metadata: Metadata = { title: { default: 'ProofOS', template: '%s | ProofOS' }, description: 'Plan it, do it, prove it.', robots: { index: false, follow: false } };
export const viewport: Viewport = { themeColor: '#14181d', width: 'device-width', initialScale: 1 };
export default function Root({ children }: { children: React.ReactNode }) {
  return <html lang="en" className={archivo.variable}><body>{children}</body></html>;
}
