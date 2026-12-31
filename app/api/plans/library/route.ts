import { bodyJson, handle, json } from '@/lib/api.ts';
import { loadLibrary, MAX_BOARD, saveLibrary } from '@/lib/plans.ts';
export const GET = handle(async uid => json(await loadLibrary(uid)));
export const PUT = handle(async (uid, req) => { await saveLibrary(uid, await bodyJson(req, MAX_BOARD)); return json({}); });
