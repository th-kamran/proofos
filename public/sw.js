// What ProofOS can do on a device while no page is open, or while there is no connection: open the last copy of a page, send what was kept, show reminders and take photos shared from other apps.
// Written by hand and served as it is, so there is no build step that could break it.
const STATIC = 'static-1', PAGES = 'pages-1';
const COPIED = ['/', '/missions', '/evidence', '/goals', '/analytics', '/coach'], FILES = /^\/(_next\/static\/|icon-\d|icon-full|badge|icon\.svg|apple-icon|favicon)/;
const SLOW = 9000, MOST = 220;

self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', e => e.waitUntil((async () => {
  for (const k of await caches.keys()) if (k !== STATIC && k !== PAGES) await caches.delete(k);
  await self.registration.navigationPreload?.enable(); await self.clients.claim();
})()));

self.addEventListener('fetch', e => {
  const r = e.request, u = new URL(r.url); if (u.origin !== location.origin) return;
  if (r.method === 'POST') { if (u.pathname === '/share') e.respondWith(share(r)); return; }
  if (r.method !== 'GET') return;
  if (r.mode === 'navigate') e.respondWith(page(e, u)); else if (FILES.test(u.pathname)) e.respondWith(file(r));
});

/** Styles, scripts, fonts and icons never change under the same name. */
async function file(r) {
  const c = await caches.open(STATIC), hit = await c.match(r); if (hit) return hit;
  const res = await fetch(r); if (res.ok && res.type === 'basic') { const keep = res.clone(); c.put(r, keep).then(async () => { const all = await c.keys(); if (all.length > MOST) await Promise.all(all.slice(0, 60).map(k => c.delete(k))); }).catch(() => {}); } // the oldest go first
  return res;
}
/** Always the newest page if there is a connection. The last copy of the main pages is kept for when there is none. */
async function page(e, u) {
  const c = await caches.open(PAGES), name = u.pathname, net = (async () => (await e.preloadResponse) || fetch(e.request))();
  const copy = async () => { const hit = COPIED.includes(name) && await c.match(name); if (!hit) return null; const h = new Headers(hit.headers), at = h.get('x-copied'); h.delete('x-copied'); return new Response((await hit.text()).replace('<html ', `<html data-copy="${at}" `), { headers: h }); };
  try {
    const res = await Promise.race([net, new Promise(r => setTimeout(r, SLOW))]) || await copy() || await net;
    if (name === '/login') e.waitUntil(caches.delete(PAGES)); // signed out: nothing of the last person stays here
    else if (!u.search && COPIED.includes(name) && res.ok && res.type === 'basic' && !res.headers.has('x-copied')) { const keep = res.clone(), h = new Headers({ 'x-copied': String(Date.now()) }); for (const k of ['content-type', 'content-security-policy', 'x-content-type-options', 'referrer-policy']) if (keep.headers.has(k)) h.set(k, keep.headers.get(k)); e.waitUntil(keep.blob().then(b => c.put(name, new Response(b, { headers: h }))).catch(() => {})); }
    return res;
  } catch { return await copy() || new Response(NOTHING, { status: 503, headers: { 'Content-Type': 'text/html; charset=utf-8' } }); }
}
const NOTHING = `<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Offline | ProofOS</title><style>body{margin:0;min-height:100dvh;display:grid;place-content:center;justify-items:start;gap:16px;padding:24px;box-sizing:border-box;background:#243a34;color:#f3f4eb;font:18px/1.45 system-ui,sans-serif}h1{margin:0;font-size:28px}p{margin:0;max-width:34ch;color:#c4cfc6}a{display:inline-block;margin-top:8px;padding:12px 20px;border-radius:10px;background:#f5e27a;color:#1c2b27;font-weight:600;text-decoration:none}</style><h1>No connection</h1><p>This page was not opened on this device before, so there is no copy of it. The Dashboard may have one.</p><a href="/">Open the Dashboard</a></html>`;

/* What was done without a connection. The pages use the same store, see components/outbox.ts. */
const db = () => new Promise((ok, no) => { const r = indexedDB.open('proofos', 1); r.onupgradeneeded = () => { r.result.createObjectStore('out', { keyPath: 'id' }); r.result.createObjectStore('shared', { keyPath: 'id' }); }; r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error); });
const run = async (store, mode, fn) => { const d = await db(); try { return await new Promise((ok, no) => { const t = d.transaction(store, mode), r = fn(t.objectStore(store)); t.oncomplete = () => ok(r?.result); t.onerror = t.onabort = () => no(t.error); }); } finally { d.close(); } };
const tell = async m => { for (const c of await self.clients.matchAll({ type: 'window' })) c.postMessage(m); };
/** Sends everything in the order it was done. Each thing has a number of its own, so the server does it only once, even if it arrives twice. */
const send = () => navigator.locks.request('outbox', async () => {
  const list = (await run('out', 'readonly', s => s.getAll())).filter(x => !x.error).sort((a, b) => a.at - b.at), said = []; let stop = '';
  for (const x of list) {
    const fd = new FormData(); fd.set('_op', x.op); fd.set('_id', x.id); for (const [k, v] of x.fields) fd.append(k, v);
    let res; try { res = await fetch('/api/act', { method: 'POST', body: fd }); } catch { stop = 'offline'; break; }
    if (res.status === 401) { stop = 'signed out'; break; }
    if (!res.ok) { stop = 'server'; break; }
    const r = await res.json(); if (r.ok) { await run('out', 'readwrite', s => s.delete(x.id)); said.push(r.message); } else await run('out', 'readwrite', s => s.put({ ...x, error: r.message }));
  }
  await tell({ type: 'outbox', sent: said.length, message: said.at(-1) ?? '', stop }); if (stop === 'offline' || stop === 'server') throw new Error(stop); // the browser tries again later
});
self.addEventListener('sync', e => { if (e.tag === 'outbox') e.waitUntil(send()); });
self.addEventListener('message', e => { if (e.data === 'send') e.waitUntil(send().catch(() => {})); });

/** Photos and links that other apps share into ProofOS. They wait here until the page asks what they prove. */
async function share(r) {
  try {
    const fd = await r.formData(), files = fd.getAll('files').filter(f => f instanceof File && f.size), text = ['title', 'text', 'url'].map(k => fd.get(k)).filter(Boolean).join('\n');
    await run('shared', 'readwrite', s => s.put({ id: 'latest', files, text, at: Date.now() })); return Response.redirect('/?add=shared', 303);
  } catch { return Response.redirect('/?add=prove', 303); }
}

/* Reminders */
self.addEventListener('push', e => {
  let d = {}; try { d = e.data.json(); } catch { /* shown without details */ }
  e.waitUntil(self.registration.showNotification(d.title || 'ProofOS', { body: d.body || '', tag: d.tag || 'proofos', renotify: true, icon: '/icon-192.png', badge: '/badge.png', data: { url: d.url || '/' } }));
});
self.addEventListener('notificationclick', e => {
  e.notification.close(); const to = new URL(e.notification.data?.url || '/', location.origin); if (to.origin !== location.origin) return;
  e.waitUntil((async () => { const [c] = await self.clients.matchAll({ type: 'window', includeUncontrolled: true }); if (!c) return self.clients.openWindow(to.href); await c.focus().catch(() => {}); return c.navigate(to.href).catch(() => self.clients.openWindow(to.href)); })());
});
self.addEventListener('pushsubscriptionchange', e => e.waitUntil((async () => { // the browser changed the address of this device
  const s = e.newSubscription ?? await self.registration.pushManager.subscribe(e.oldSubscription.options), k = s.toJSON(), fd = new FormData(); fd.set('_op', 'saveDevice'); fd.set('endpoint', k.endpoint); fd.set('p256dh', k.keys.p256dh); fd.set('auth', k.keys.auth); await fetch('/api/act', { method: 'POST', body: fd });
})()));
