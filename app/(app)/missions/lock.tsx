'use client';
import { Confirm } from '@/components/form.tsx';
/** Locking also saves whatever is typed in the outcomes form above. */
export function LockPlan({ date, count, missing }: { date: string; count: number; missing: string }) {
  if (missing) return <p>{missing}</p>;
  return <Confirm op="lockPlan" values={{ date }} label="Lock the plan" className="btn btn-main" yes="Yes, I commit to this" question={`${count === 1 ? 'This task becomes a commitment' : `These ${count} tasks become commitments`}. You will not be able to edit or delete ${count === 1 ? 'it' : 'them'} afterwards.`}
    prepare={fd => { const f = document.getElementById('plan') as HTMLFormElement | null; if (f) new FormData(f).forEach((v, k) => { if (k !== 'date') fd.append(k, v); }); }} />;
}
