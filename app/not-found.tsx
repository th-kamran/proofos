import Link from 'next/link';
export default function NotFound() { return <main className="grid min-h-dvh place-content-center justify-items-start gap-4 p-6"><h1>There is nothing here</h1><p className="text-muted">The address may be wrong, or the page has moved.</p><Link href="/" className="btn btn-main">Go to Overview</Link></main>; }
