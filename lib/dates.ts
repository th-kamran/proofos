// All day boundaries use Kathmandu time, wherever the server or the person is.
export const TZ = 'Asia/Kathmandu';
const fmt = new Intl.DateTimeFormat('en-CA', { timeZone: TZ, year: 'numeric', month: '2-digit', day: '2-digit' });
export const dayOf = (d: Date) => fmt.format(d);
export const today = () => dayOf(new Date());
const utc = (k: string) => new Date(k + 'T00:00:00Z');
export const isDay = (k: unknown): k is string => typeof k === 'string' && /^\d{4}-\d\d-\d\d$/.test(k) && !isNaN(+utc(k)) && utc(k).toISOString().slice(0, 10) === k;
export const shift = (k: string, n: number) => { const d = utc(k); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); };
export const between = (a: string, b: string) => Math.round((+utc(b) - +utc(a)) / 864e5);
export const range = (a: string, b: string) => Array.from({ length: Math.max(0, between(a, b) + 1) }, (_, i) => shift(a, i));
export const weekday = (k: string) => utc(k).getUTCDay();
export const weekStart = (k: string) => shift(k, -weekday(k)); // the week starts on Sunday, as in Nepal
/** "Every day", "Mon to Fri" or "Mon, Wed" from a set of weekdays with one bit each, Sunday first. */
export const weekdaysOf = (set: number) => { const n = [0, 1, 2, 3, 4, 5, 6].filter(i => set & 1 << i), name = (i: number) => ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'][i]; return set === 127 ? 'Every day' : n.length > 2 && n.at(-1)! - n[0] === n.length - 1 ? `${name(n[0])} to ${name(n.at(-1)!)}` : n.map(name).join(', '); };
export const until = (date: string, now: string) => { const n = between(now, date); return n === 0 ? 'today' : n === 1 ? 'tomorrow' : `in ${n} days`; };
export const monthStart = (k: string) => k.slice(0, 8) + '01';
export const monthEnd = (k: string) => { const [y, m] = k.split('-').map(Number); return new Date(Date.UTC(y, m, 0)).toISOString().slice(0, 10); };
export const dayNumber = (k: string) => between(k.slice(0, 4) + '-01-01', k) + 1;
export const nice = (k: string, o: Intl.DateTimeFormatOptions = { day: 'numeric', month: 'short' }) => utc(k).toLocaleDateString('en-GB', { ...o, timeZone: 'UTC' });
/** A day and a time in Nepal as a moment. Nepal has no summer time. */
export const at = (k: string, time: string) => new Date(`${k}T${time}:00+05:45`);
export const clock = (d: Date | string) => new Date(d).toLocaleTimeString('en-GB', { timeZone: TZ, hour: '2-digit', minute: '2-digit' });
/** Non-breaking spaces, so "1 h 25 min" never splits over two lines. */
export const mins = (m: number) => { const r = Math.round(m); return (r < 60 ? `${r} min` : `${Math.floor(r / 60)} h${r % 60 ? ` ${r % 60} min` : ''}`).replaceAll(' ', '\u00a0'); };
export const dueText = (due: string, now: string) => { const left = between(now, due); return left < 0 ? `${-left} ${left === -1 ? 'day' : 'days'} overdue` : left === 0 ? 'Due today' : left <= 14 ? `${left} ${left === 1 ? 'day' : 'days'} left` : `Due ${nice(due, due.slice(0, 4) === now.slice(0, 4) ? undefined : { day: 'numeric', month: 'short', year: 'numeric' })}`; };
