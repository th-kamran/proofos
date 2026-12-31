import { bodyJson, handle, json } from '@/lib/api.ts';
import { loadPlan, MAX_BOARD, savePlan } from '@/lib/plans.ts';
type P = { goal: string };
export const GET = handle<P>(async (uid, req, { goal }) => {
  const plan = await loadPlan(uid, goal, Number(new URL(req.url).searchParams.get('since') ?? -1));
  return !plan ? json({ message: 'That goal could not be found.' }, 404) : plan === 'same' ? new Response(null, { status: 204 }) : json(plan);
});
export const PUT = handle<P>(async (uid, req, { goal }) => {
  const saved = await savePlan(uid, goal, await bodyJson(req, MAX_BOARD));
  return saved ? json(saved) : json(await loadPlan(uid, goal), 409); // someone saved first: send back what they saved, to merge
});
