'use client';
import Problem from './(app)/error.tsx';
/** Catches what the page groups cannot: a failure in their own layouts, which look up the signed-in person first. */
export default function AnyProblem(p: { retry: () => void }) { return <main className="grid min-h-dvh place-content-center p-6"><Problem {...p} /></main>; }
