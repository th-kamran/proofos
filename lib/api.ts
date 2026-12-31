// Shared by the addresses the drawing board talks to: signed-in people only, from this site only, with a readable message when something is refused.
import { ZodError } from 'zod';
import { UserError } from './errors.ts';
import { currentUser } from './session.ts';

export const json = (data: unknown, status = 200) => Response.json(data, { status, headers: { 'Cache-Control': 'no-store' } });
const say = (status: number, message: string) => json({ message }, status);
class TooBig extends Error {}

export const handle = <P>(run: (uid: string, req: Request, params: P) => Promise<Response>) => async (req: Request, { params }: { params: Promise<P> }) => {
  const from = req.headers.get('sec-fetch-site');
  if (req.method !== 'GET' && from && from !== 'same-origin') return say(403, 'This can only be changed from the app itself.');
  const u = await currentUser();
  if (!u) return say(401, 'You are signed out.');
  try { return await run(u.id, req, await params); }
  catch (e) {
    if (e instanceof UserError) return say(422, e.message);
    if (e instanceof TooBig) return say(413, 'This is too large to save.');
    if (e instanceof ZodError || e instanceof SyntaxError) return say(400, 'That could not be read.');
    console.error(e); return say(500, 'Something went wrong on the server.');
  }
};
export async function body(req: Request, max: number) {
  if (Number(req.headers.get('content-length')) > max) throw new TooBig();
  const b = new Uint8Array(await req.arrayBuffer());
  if (b.length > max) throw new TooBig();
  return b;
}
export const bodyJson = async (req: Request, max: number) => JSON.parse(new TextDecoder().decode(await body(req, max)));
