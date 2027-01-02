import { IMAGE } from './files.ts';
import type { Opened } from './store.ts';
/** Uploaded files are never trusted: the browser may show pictures and has to download the rest, and nothing inside them can run. */
export const fileReply = (f: Opened | null, keep = 'private, max-age=31536000, immutable') => !f ? new Response('Not found', { status: 404 }) : new Response(new Uint8Array(f.data), { headers: {
  'Content-Type': f.mime, 'Content-Disposition': `${IMAGE.includes(f.mime) ? 'inline' : 'attachment'}; filename*=UTF-8''${encodeURIComponent(f.name)}`,
  'Content-Security-Policy': "default-src 'none'; sandbox", 'X-Content-Type-Options': 'nosniff', 'Cache-Control': keep, Vary: 'Cookie',
} });
