'use client';
import dynamic from 'next/dynamic';
import { warmOverlays } from './overlay.tsx';
/** What opens only after a tap is not part of the first load. Once the page is quiet it is fetched, so it opens at once, and it is there without a connection too. */
const load = { prove: () => import('./prove.tsx'), compose: () => import('./compose.tsx'), slip: () => import('./distraction.tsx'), planner: () => import('./planner.tsx'), studio: () => import('./studio.tsx'), focus: () => import('./focus.tsx'), viewer: () => import('./viewer.tsx') };
/** Fetching can fail when the connection goes away at the wrong moment. The page stays as it is and says so. */
const Missing = () => <p role="alert" className="py-6">This part is not on this device yet. Reload the page once you are connected. After that it works without a connection too.</p>, None = () => null;
const wait = () => <p role="status" className="py-6 text-soft">One moment…</p>;
export const Prove = dynamic(() => load.prove().then(m => m.Prove).catch(() => Missing as never), { ssr: false, loading: wait });
export const Compose = dynamic(() => load.compose().then(m => m.Compose).catch(() => Missing as never), { ssr: false, loading: wait });
export const Repeat = dynamic(() => load.compose().then(m => m.Repeat).catch(() => Missing as never), { ssr: false, loading: wait });
export const Slip = dynamic(() => load.slip().then(m => m.Slip).catch(() => Missing as never), { ssr: false, loading: wait });
export const QuickAdd = dynamic(() => load.planner().then(m => m.QuickAdd).catch(() => Missing as never), { ssr: false, loading: wait });
export const Studio = dynamic(() => load.studio().then(m => m.Studio).catch(() => Missing as never), { ssr: false, loading: wait });
export const Focus = dynamic(() => load.focus().then(m => m.Focus).catch(() => None as never), { ssr: false });
export const Viewer = dynamic(() => load.viewer().then(m => m.Viewer).catch(() => None as never), { ssr: false });
export const warm = () => { warmOverlays(); for (const f of Object.values(load)) void f().catch(() => {}); };
