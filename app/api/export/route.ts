import { Readable } from 'node:stream';
import { q, type Row } from '@/lib/db.ts';
import { currentUser } from '@/lib/session.ts';
import { today } from '@/lib/dates.ts';

const SOURCES = Object.entries({
  ...Object.fromEntries(['goals', 'goal_updates', 'exams', 'days', 'tasks', 'routines', 'revisits', 'time_entries', 'evidence', 'distractions', 'coach_reports', 'goal_plans', 'plan_library', 'reminders', 'checks'].map(t => [t, `select * from ${t} where user_id = $1`])),
  partners: 'select id, name, files, areas, created_at, seen_at from partners where user_id = $1',
  files: 'select id, name, mime, size, sha256, created_at from files where user_id = $1',
  plan_files: 'select goal_id, id, mime, size, created_at from plan_files where user_id = $1',
});
/** Sent table by table: Vercel refuses replies above 4.5 MB unless they are streamed, and several goal boards can pass that. */
async function* records(u: Row) {
  yield `{\n"exported_at": ${JSON.stringify(new Date())},\n"account": ${JSON.stringify({ name: u.name, email: u.email, settings: u.settings })}`;
  for (const [name, sql] of SOURCES) yield `,\n"${name}": ${JSON.stringify(await q(sql, [u.id]), null, 1)}`;
  yield '\n}\n';
}
export async function GET() {
  const u = await currentUser(); if (!u) return new Response('Not found', { status: 404 });
  return new Response(Readable.toWeb(Readable.from(records(u))) as ReadableStream, { headers: { 'Content-Type': 'application/json', 'Content-Disposition': `attachment; filename="proofos-${today()}.json"`, 'Cache-Control': 'no-store' } });
}
