// Checks a running ProofOS from the outside, without an account, in a few seconds: npm run smoke -- https://your-app.vercel.app
export {}; // a module, so its names stay in this file
const base = (process.argv[2] ?? 'http://localhost:4330').replace(/\/+$/, ''), someone = '00000000-0000-4000-8000-000000000000';
const get = (path: string, init: RequestInit = {}) => fetch(path.startsWith('http') ? path : base + path, { redirect: 'manual', signal: AbortSignal.timeout(30_000), ...init });
const must = (ok: unknown, why: string) => { if (!ok) throw new Error(why); };
const status = async (path: string, want: number, init?: RequestInit) => { const r = await get(path, init); must(r.status === want, `${path} answered ${r.status} instead of ${want}`); return r; };

const checks: Record<string, () => Promise<unknown>> = {
  'the sign-in page opens, with its styles and scripts': async () => {
    const html = await (await status('/login', 200)).text(); must(html.includes('attach the proof'), 'the sign-in page has other content than expected');
    const files = [...new Set([...html.matchAll(/(?:src|href)="(\/_next\/static\/[^"]+)"/g)].map(m => m[1]))]; must(files.length > 3, 'no scripts or styles were found');
    await Promise.all(files.map(f => status(f.replaceAll('&amp;', '&'), 200)));
  },
  'new people find a form to create an account': async () => {
    must((await (await status('/login', 200)).text()).includes('href="/signup"'), 'the sign-in page does not lead to it'); const html = await (await status('/signup', 200)).text();
    for (const f of ['name', 'email', 'password']) must(html.includes(`name="${f}"`), `it does not ask for the ${f}`); console.log(html.includes('name="code"') ? '  a sign-up code is needed' : '  anyone with the address can sign up');
  },
  'pages are closed to visitors': () => Promise.all(['/', '/missions', '/missions/review', '/evidence', '/goals', `/goals/${someone}/plan`, '/analytics', '/coach', '/settings'].map(async p => { const r = await status(p, 307); must(r.headers.get('location')?.endsWith('/login'), `${p} sends visitors to ${r.headers.get('location')}`); })),
  'records, files and boards are closed to visitors': () => Promise.all([status('/api/export', 404), status('/api/find?q=test', 404), status(`/api/files/${someone}`, 404), status('/api/plans/library', 401), status(`/api/plans/${someone}`, 401), status('/api/export', 404, { headers: { cookie: 'proofos_session=made-up' } })]),
  'the privacy page is open, and private links cannot be guessed': async () => {
    must((await (await status('/privacy', 200)).text()).includes('Who can see it'), 'the privacy page has other content than expected'); must((await (await status(`/w/${'a'.repeat(32)}`, 200)).text()).includes('This link no longer works'), 'a made-up link opens something'); await status(`/w/${'a'.repeat(32)}/files/${someone}`, 404);
  },
  'a phone can work offline, and nobody else can send for it': async () => {
    const r = await status('/sw.js', 200); must(r.headers.get('cache-control')?.includes('no-cache') && r.headers.get('content-type')?.includes('javascript'), 'the service worker is not served as it should be'); await status('/api/act', 403, { method: 'POST' }); await status('/api/act', 401, { method: 'POST', headers: { 'sec-fetch-site': 'same-origin' } });
    for (const q of ['daily', 'reminders']) { const x = await get(`/api/queue/${q}`, { method: 'POST', body: '{}' }); must(x.status >= 400 || (await x.text()).includes('There is nothing here'), `anyone can start ${q}`); }
  },
  'security headers are set': async () => {
    const h = (await get('/login')).headers; const csp = h.get('content-security-policy') ?? ''; must(csp.includes("frame-ancestors 'none'"), 'other sites can put the app in a frame'); must(csp.includes("connect-src 'self'") && csp.includes("default-src 'self'"), 'pages may talk to other sites'); must(h.get('x-content-type-options') === 'nosniff', 'nosniff is missing'); must(h.get('x-robots-tag') === 'noindex', 'search engines may list the app'); must(!h.get('x-powered-by'), 'the app names its software');
  },
  'it installs on a phone: manifest and icons': async () => {
    const m = await (await status('/manifest.webmanifest', 200)).json(); must(m.name === 'ProofOS' && m.icons.length > 1, 'the manifest is incomplete');
    for (const i of m.icons) must((await status(i.src, 200)).headers.get('content-type')?.startsWith('image/'), `${i.src} is not a picture`);
  },
  'an unknown address says so': () => status('/nothing-here', 404),
  'the connection is encrypted': async () => { if (!base.startsWith('https:')) return; const r = await get(base.replace('https:', 'http:') + '/login'); must(r.status >= 300 && r.status < 400 && r.headers.get('location')?.startsWith('https:'), 'plain http is not redirected'); must((await get('/login')).headers.get('strict-transport-security'), 'strict transport security is missing'); },
  'it answers quickly': async () => { await get('/login'); const t = performance.now(); await (await get('/login')).text(); const ms = Math.round(performance.now() - t); console.log(`  sign-in page in ${ms} ms`); must(ms < 3000, `the sign-in page took ${ms} ms`); },
};
console.log(`Checking ${base}`);
const results = await Promise.all(Object.entries(checks).map(async ([name, run]) => { try { await run(); console.log(`✔ ${name}`); return true; } catch (e) { console.log(`✖ ${name}: ${e instanceof Error ? e.message : e}`); return false; } }));
console.log(results.every(Boolean) ? 'All checks passed.' : `${results.filter(r => !r).length} of ${results.length} checks failed.`); process.exit(results.every(Boolean) ? 0 : 1);
