import { q } from '@/lib/db.ts';
import { currentUser } from '@/lib/session.ts';
import { today } from '@/lib/dates.ts';
export async function GET() {
  const u = await currentUser(); if (!u) return new Response('Not found', { status: 404 });
  const out: Record<string, unknown> = { exported_at: new Date(), account: { name: u.name, email: u.email, settings: u.settings } };
  for (const t of ['goals', 'goal_updates', 'days', 'tasks', 'time_entries', 'evidence', 'distractions', 'coach_reports', 'goal_plans', 'plan_library']) out[t] = await q(`select * from ${t} where user_id = $1`, [u.id]);
  out.files = await q('select id, name, mime, size, sha256, created_at from files where user_id = $1', [u.id]);
  out.plan_files = await q('select goal_id, id, mime, size, created_at from plan_files where user_id = $1', [u.id]);
  return new Response(JSON.stringify(out, null, 1), { headers: { 'Content-Type': 'application/json', 'Content-Disposition': `attachment; filename="proofos-${today()}.json"`, 'Cache-Control': 'no-store' } });
}
