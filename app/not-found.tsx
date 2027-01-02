import Link from 'next/link';
import { Block } from '@/components/ui.tsx';
export default function NotFound() { return <main className="grid min-h-dvh content-center justify-items-start gap-5 px-5 sm:px-10 lg:px-16"><Block state="planned" size={56} /><h1 className="!text-5xl">There is nothing here</h1><p className="max-w-[44ch] text-lg text-soft">The address may be wrong, or the page has moved.</p><Link href="/" className="btn btn-now">Go to the Dashboard</Link></main>; }
