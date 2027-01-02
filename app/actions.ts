'use server';
import { headers } from 'next/headers';
import { redirect } from 'next/navigation';
import { revalidatePath } from 'next/cache';
import { after } from 'next/server';
import { ZodError } from 'zod';
import * as A from '@/lib/auth.ts';
import * as O from '@/lib/ops.ts';
import * as P from '@/lib/plan.ts';
import * as S from '@/lib/study.ts';
import * as W from '@/lib/partner.ts';
import * as R from '@/lib/remind.ts';
import { dropDevice, push, saveDevice } from '@/lib/push.ts';
import { askCoach } from '@/lib/coach.ts';
import { loadStarter } from '@/lib/starter.ts';
import { UserError } from '@/lib/errors.ts';
import { countChange } from '@/lib/limits.ts';
import { noteProblem } from '@/lib/problems.ts';
import { clearSession, requireUser, sessionToken, setSession } from '@/lib/session.ts';
import { shift, today } from '@/lib/dates.ts';
import { q, type Row } from '@/lib/db.ts';

export type Result = { ok: boolean; message: string };
const problem = (e: unknown): Result => {
  if (e instanceof UserError) return { ok: false, message: e.message };
  if (e instanceof ZodError) return { ok: false, message: e.issues[0]?.message ?? 'Check what you entered.' };
  console.error(e); after(() => noteProblem('operation', e));
  return { ok: false, message: 'Something went wrong on the server and nothing was saved. Try again.' };
};

const from = async () => { const h = await headers(); return { ip: h.get('x-forwarded-for')?.split(',')[0].trim() || 'local', origin: h.get('origin') }; };
/** Signing in and up, and a new password with a code from an email. */
export async function enter(mode: 'in' | 'up' | 'code' | 'reset', fd: FormData): Promise<Result> {
  try {
    const where = await from(), email = fd.get('email'), password = fd.get('password'), code = fd.get('code');
    if (mode === 'code') { await A.sendResetCode({ email, ...where }); return { ok: true, message: '' }; }
    await setSession(mode === 'up' ? await A.signUp({ email, password, name: fd.get('name'), code, ...where }) : mode === 'reset' ? await A.resetPassword({ email, password, code, ...where }) : await A.signIn({ email, password, ...where }));
  } catch (e) { return problem(e); }
  redirect('/');
}
export async function leave() { const t = await sessionToken(); if (t) await A.signOut(t); await clearSession(); redirect('/login'); }

const ops: Record<string, (u: Row, f: Row, fd: FormData) => Promise<string | void>> = {
  saveTask: async (u, f) => { const id = await O.saveTask(u.id, f.date, f, f.id || undefined); if (f.repeat != null) await P.repeat(u.id, id, f.repeat); return f.quiet ? '' : 'Saved.'; },
  deleteTask: async (u, f) => { await O.deleteTask(u.id, f.id); },
  carryTask: async (u, f) => { await P.carry(u.id, f.id, f.date); },
  repeatTask: async (u, f) => { await O.repeatTask(u.id, f.id, f.date); },
  samePlan: async (u, f) => { const n = await P.samePlan(u.id, f.from, f.date); return n ? '' : 'Nothing from that day fits any more.'; },
  letGo: async (u, f) => { await O.letGo(u.id, f.id, f.reason); },
  dropAll: async (u, f) => { await P.dropAll(u.id, f.ids); return 'Dropped. The days they were missed keep their record.'; },
  unlockPlan: async (u, f) => { await P.unlockDay(u.id, f.date); },
  repeat: async (u, f) => { await P.repeat(u.id, f.id, f.days); return +f.days ? 'It is now in your plan on those days by itself.' : 'It no longer repeats.'; },
  stopRoutine: async (u, f) => { await P.stopRoutine(u.id, f.id); return 'Stopped. What is already planned stays.'; },
  setRest: async (u, f) => { await P.setRest(u.id, f.from, f.to, f.kind); },
  saveDaysOff: async (u, _f, fd) => { await P.saveDaysOff(u.id, fd.getAll('day')); return 'Saved.'; },
  planRevisit: async (u, f) => { await S.planRevisit(u.id, f.id, f.date); },
  endRevisit: async (u, f) => { await S.endRevisit(u.id, f.id); },
  bringBack: async (u, f) => { await S.bringBack(u.id, f.id); return 'It comes back in 2 days as a test, then after 7, 21 and 60.'; },
  saveExam: async (u, f) => { await S.saveExam(u.id, f); return 'Saved.'; },
  deleteExam: async (u, f) => { await S.deleteExam(u.id, f.id); },
  savePlan: async (u, f, fd) => { await O.savePlan(u.id, f.date, { outcomes: fd.getAll('outcome'), commitments: f.commitments }); return 'Outcomes saved.'; },
  lockPlan: async (u, f, fd) => {
    if (fd.has('outcome')) await O.savePlan(u.id, f.date, { outcomes: fd.getAll('outcome'), commitments: f.commitments });
    await O.commitDay(u.id, f.date); after(() => R.arm(u.id)); // tasks with a start time may ring
  },
  startTask: async (u, f) => { await O.startTask(u.id, f.id); },
  pauseTask: async (u, f) => { await O.pauseTask(u.id, f.id); },
  completeTask: async (u, f) => { await O.completeTask(u.id, f.id, f.undo !== '1'); },
  saveNotes: async (u, f) => { await O.saveNotes(u.id, f.id, f as any); return 'Notes saved.'; },
  addEvidence: async (u, f, fd) => {
    const file = fd.get('file'), small = fd.get('thumb'), read = async (x: File) => new Uint8Array(await x.arrayBuffer());
    const up = file instanceof File && file.size ? { name: file.name, bytes: await read(file), thumb: small instanceof File && small.size ? await read(small) : null } : null;
    const r = await O.addEvidence(u.id, f, up);
    return `${r.unproven || f.kind === 'manual' ? 'Saved' : 'Proof saved'} as ${r.code}.${r.unproven ? ' The page did not open for everyone, so it only counts as your own record. Add a screenshot to prove it.' : ''}${r.after ? ' The day was already closed, so its score stays the same.' : ''}`;
  },
  removeEvidence: async (u, f) => { await O.removeEvidence(u.id, f.id); },
  closeDay: async (u, f) => {
    await O.closeDay(u.id, f.date, f); const to = f.date === today() ? shift(f.date, 1) : today(); let ids: unknown = []; try { ids = JSON.parse(f.next || '[]'); } catch { /* nothing to move */ }
    for (const id of Array.isArray(ids) ? ids.slice(0, 8) : []) await P.carry(u.id, id, to).catch(e => { if (!(e instanceof UserError)) throw e; }); // a full or locked day takes no more
  },
  logDistraction: async (u, f) => { await O.logDistraction(u.id, f); return 'Logged.'; },
  removeDistraction: async (u, f) => { await O.removeDistraction(u.id, f.id); },
  saveGoal: async (u, f) => { await O.saveGoal(u.id, f, f.id || undefined); return 'Goal saved.'; },
  goalStatus: async (u, f) => { await O.setGoalStatus(u.id, f.id, f.status); },
  goalMetric: async (u, f) => { await O.updateGoalMetric(u.id, f.id, f); return 'Number saved.'; },
  starterGoals: async u => { await loadStarter(u.id); },
  saveSettings: async (u, f) => { await O.saveSettings(u.id, f); return f.calendar ? '' : 'Saved.'; },
  changePassword: async (u, f) => { await A.changePassword(u.id, f.current, f.next, (await sessionToken())!, (await from()).origin); return 'Password changed. Other devices were signed out.'; },
  signOutOthers: async u => { await A.signOutOthers(u.id, (await sessionToken())!); return 'Every other device is signed out.'; },
  moveToNeon: async (u, f) => { await A.moveToNeon(u.id, f.password, (await from()).origin); return 'Done. A forgotten password can now be reset by email.'; },
  sendConfirmCode: async u => { await A.sendConfirmCode(u, (await from()).origin); return 'The code is on its way.'; },
  confirmEmail: async (u, f) => { await A.confirmEmail(u, f.code, (await from()).origin); return 'Your email is confirmed.'; },
  saveDevice: async (u, f) => { await saveDevice(u.id, f); },
  dropDevice: async (u, f) => { await dropDevice(u.id, f.endpoint); },
  saveReminder: async (u, f) => { await R.saveReminder(u.id, f.kind, f.time); },
  noReminders: async u => { await q(`update users set settings = settings || '{"no_reminders": true}' where id = $1`, [u.id]); },
  testReminder: async u => { const n = await push(u.id, { title: 'This is a test', body: 'Reminders from ProofOS look like this.', url: '/settings', tag: 'test' }).catch(() => 0); if (!n) throw new UserError('No device could be reached. Turn the reminders off and on again on your phone.'); return n === 1 ? 'Sent to 1 device.' : `Sent to ${n} devices.`; },
  dropPartner: async (u, f) => { await W.dropPartner(u.id, f.id); return 'The link no longer works.'; },
  readChecks: async u => { await W.markRead(u.id); },
  askCoach: async (u, f) => {
    const kind = ['daily', 'weekly', 'monthly', 'question'].includes(f.kind) ? f.kind : 'question', text = String(f.question ?? '').trim().slice(0, 1000);
    if (kind === 'question' && text.length < 5) throw new UserError('Write your question first.');
    await askCoach(u, kind, kind === 'question' ? text : ''); return 'Review ready below.';
  },
};
/** The end of an account. Afterwards there is nobody to sign in as. */
export async function removeAccount(fd: FormData): Promise<Result> {
  const u = await requireUser();
  try { await A.deleteAccount(u.id, fd.get('password'), (await from()).origin); await clearSession(); } catch (e) { return problem(e); }
  redirect('/login?deleted=1');
}
/** Makes a private link for a proof partner. Its secret part is only ever returned here. */
export async function makeLink(fd: FormData): Promise<Result & { link?: string }> {
  const u = await requireUser(), id = fd.get('id');
  try { const token = id ? await W.renewPartner(u.id, id) : await W.addPartner(u.id, { name: fd.get('name'), files: fd.get('files') === 'on', areas: fd.getAll('area') }); revalidatePath('/settings'); return { ok: true, message: '', link: `/w/${token}` }; }
  catch (e) { return problem(e); }
}
/** From a partner, who has the link and no account. */
export async function answerProof(token: string, input: { evidence: string; verdict: string; note?: string }): Promise<Result> {
  try { const p = await W.byLink(String(token)); if (!p) return { ok: false, message: 'This link no longer works. Ask for a new one.' }; await W.answer(p, input); revalidatePath(`/w/${token}`); return { ok: true, message: '' }; }
  catch (e) { return problem(e); }
}
export async function mutate(op: string, fd: FormData): Promise<Result> {
  const u = await requireUser();
  if (typeof op !== 'string' || !Object.hasOwn(ops, op) || !(fd instanceof FormData)) return { ok: false, message: 'Unknown action.' };
  // Something that was kept on a phone may arrive twice. The number it carries is taken once; the second time it gets the same answer.
  const id = String(fd.get('_id') ?? ''), once = /^[0-9a-f-]{36}$/.test(id); fd.delete('_id');
  try {
    if (once && !(await q('insert into arrivals (user_id, id) values ($1,$2) on conflict do nothing returning id', [u.id, id])).length) return { ok: true, message: (await q('select message from arrivals where user_id = $1 and id = $2', [u.id, id]))[0]?.message ?? '' };
    await countChange(u.id); const message = await ops[op](u, Object.fromEntries(fd), fd) ?? ''; if (once && message) await q('update arrivals set message = $3 where user_id = $1 and id = $2', [u.id, id, message]);
    revalidatePath('/', 'layout'); return { ok: true, message };
  } catch (e) { if (once) await q('delete from arrivals where user_id = $1 and id = $2', [u.id, id]).catch(() => {}); return problem(e); }
}
