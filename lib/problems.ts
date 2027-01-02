// Keeps what went wrong on the server, because the host forgets its own log after an hour. Only the kind of error and where it happened, never what a person typed.
import { q } from './db.ts';
export async function noteProblem(place: string, e: unknown) {
  const x = e as { name?: string; message?: string; code?: string; digest?: string }, message = `${x?.name ?? 'Error'}${x?.code ? ` ${x.code}` : ''}: ${String(x?.message ?? e).split('\n')[0].slice(0, 300)}`;
  await q('insert into problems (place, message) values ($1,$2)', [place.slice(0, 120), message]).catch(() => {}); // the database may be the problem
}
