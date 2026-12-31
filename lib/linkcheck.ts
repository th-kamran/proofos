// Asks a link once, from the server, whether anyone can open it. It proves the page is public, not who made it.
import https from 'node:https';
import { lookup } from 'node:dns';
import { BlockList, isIP } from 'node:net';

const blocked = new BlockList();
for (const [ip, bits] of [['0.0.0.0', 8], ['10.0.0.0', 8], ['100.64.0.0', 10], ['127.0.0.0', 8], ['169.254.0.0', 16], ['172.16.0.0', 12], ['192.0.0.0', 24], ['192.0.2.0', 24], ['192.88.99.0', 24], ['192.168.0.0', 16], ['198.18.0.0', 15], ['198.51.100.0', 24], ['203.0.113.0', 24], ['224.0.0.0', 3]] as const) blocked.addSubnet(ip, bits, 'ipv4');
const publicV6 = new BlockList(); publicV6.addSubnet('2000::', 3, 'ipv6');
const embedsV4 = new BlockList(); embedsV4.addSubnet('2002::', 16, 'ipv6'); embedsV4.addSubnet('2001::', 23, 'ipv6');
export const isPublicIp = (ip: string) => isIP(ip) === 4 ? !blocked.check(ip) : isIP(ip) === 6 ? publicV6.check(ip, 'ipv6') && !embedsV4.check(ip, 'ipv6') : false;

export function parseLink(text: string): URL | null {
  try { const u = new URL(text.trim()); return ['https:', 'http:'].includes(u.protocol) && !u.username && !u.password && u.hostname.includes('.') && !isIP(u.hostname) ? u : null; } catch { return null; }
}
export type LinkCheck = { ok: boolean; dead?: boolean; note: string };
/** Private pages usually redirect to a sign-in page that opens for anyone, so opening is not enough. */
export const isSignIn = (u: URL) => /(^|[./_-])(log-?in|sign-?in|servicelogin|accounts|auth|sso|checkpoint)([./_-]|$)/i.test(u.hostname + u.pathname);
type Reply = { status: number; next?: string } | { error: string };
function visit(u: URL, ms: number): Promise<Reply> {
  return new Promise(done => {
    // The address is validated at the moment of connecting, so a name cannot switch to a private address in between.
    const req = https.request(u, { method: 'GET', agent: false, headers: { 'User-Agent': 'Mozilla/5.0 (compatible; link-check)', Accept: 'text/html,*/*' },
      lookup: (host, opts, cb: any) => lookup(host, { all: true }, (e, list) => {
        const bad = !e && (!list.length || list.some(a => !isPublicIp(a.address)));
        if (e || bad) return cb(e ?? new Error('private address'));
        (opts as any).all ? cb(null, list) : cb(null, list[0].address, list[0].family);
      }) }, res => { done({ status: res.statusCode ?? 0, next: res.headers.location }); res.destroy(); });
    const kill = setTimeout(() => req.destroy(new Error('slow')), Math.max(1, ms));
    req.on('close', () => clearTimeout(kill)); req.on('error', (e: NodeJS.ErrnoException) => done({ error: e.code ?? e.message })); req.end();
  });
}
export async function checkLink(first: URL): Promise<LinkCheck> {
  const no = (note: string) => ({ ok: false, note }), end = Date.now() + 9000;
  let u = first;
  for (let hop = 0; hop < 6; hop++) {
    if (u.protocol !== 'https:' || (u.port && u.port !== '443')) return no('Only https links can be checked, so this one was not opened.');
    const r = await visit(u, end - Date.now());
    if ('error' in r) return r.error === 'ENOTFOUND' && !hop ? { ok: false, dead: true, note: 'That website does not exist. Check the link for typing mistakes.' } : no('The page could not be reached when it was submitted.');
    if (r.status >= 300 && r.status < 400 && r.next) {
      let next: URL | null = null; try { next = parseLink(new URL(r.next, u).href); } catch { /* not an address */ }
      if (!next) return no('The link leads somewhere that cannot be checked.');
      u = next; continue;
    }
    if (r.status === 404 || r.status === 410) return { ok: false, dead: true, note: `That page does not exist (status ${r.status}). Check the link, or make sure the page is published.` };
    if (r.status === 401 || (r.status < 300 && hop > 0 && isSignIn(u))) return no('The page asks for a sign-in, so nobody else can check it.');
    if (r.status >= 200 && r.status < 300) return { ok: true, note: `Opened publicly without a login (status ${r.status}). This shows the page exists, not who made it.` };
    return no(`The website did not let the page be checked (status ${r.status}).`);
  }
  return no('The link redirects too many times to be checked.');
}
