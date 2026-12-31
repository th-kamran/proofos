import { body, handle, json } from '@/lib/api.ts';
import { loadPicture, MAX_PICTURE, savePicture } from '@/lib/plans.ts';
type P = { goal: string; file: string };
export const GET = handle<P>(async (uid, _req, { goal, file }) => {
  const f = await loadPicture(uid, goal, file);
  return f ? new Response(new Uint8Array(f.data), { headers: { 'Content-Type': f.mime, 'Content-Security-Policy': "default-src 'none'; style-src 'unsafe-inline'; sandbox", 'X-Content-Type-Options': 'nosniff', 'Cache-Control': 'private, max-age=31536000, immutable', Vary: 'Cookie' } }) : json({ message: 'That picture could not be found.' }, 404);
});
export const PUT = handle<P>(async (uid, req, { goal, file }) => { await savePicture(uid, goal, file, await body(req, MAX_PICTURE)); return json({}); });
