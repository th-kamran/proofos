import { mutate } from '@/app/actions.ts';
import { currentUser } from '@/lib/session.ts';
const LATER = ['completeTask', 'addEvidence', 'logDistraction', 'saveNotes', 'saveDevice']; // what a phone may send by itself once it has a connection
/** The same operations as on the pages, for the service worker. Only requests from this site are accepted. */
export async function POST(req: Request) {
  const site = req.headers.get('sec-fetch-site'); if (site ? site !== 'same-origin' : new URL(req.headers.get('origin') ?? 'x:').host !== req.headers.get('host')) return new Response(null, { status: 403 });
  if (!await currentUser()) return new Response(null, { status: 401 });
  const fd = await req.formData(), op = String(fd.get('_op')); fd.delete('_op'); if (!LATER.includes(op)) return new Response(null, { status: 400 });
  return Response.json(await mutate(op, fd));
}
