'use client';
import Problem from './(app)/error.tsx';
/** Catches what the page groups cannot: a failure in their own layouts, which look up the signed-in person first. */
export default function AnyProblem(p: { retry: () => void }) { return <main className="grid min-h-dvh content-center px-5 sm:px-10 lg:px-16"><Problem {...p} /></main>; }
