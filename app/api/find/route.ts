import { findAnything } from '@/lib/queries.ts';
import { currentUser } from '@/lib/session.ts';
export async function GET(req: Request) {
  const u = await currentUser(); if (!u) return new Response('Not found', { status: 404 });
  const words = (new URL(req.url).searchParams.get('q') ?? '').trim();
  return Response.json(words.length < 2 ? { tasks: [], goals: [], evidence: [] } : await findAnything(u.id, words), { headers: { 'Cache-Control': 'no-store' } });
}
