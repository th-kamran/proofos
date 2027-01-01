// Reads a duration, a clock time and a priority out of a task title: "Solve 20 numericals 90m 19:30 p0".
export type ReadTitle = { title: string; minutes?: number; time?: string; priority?: number; found: string[] };
export function readTitle(raw: string): ReadTitle {
  const out: ReadTitle = { title: raw, found: [] };
  const take = (re: RegExp, use: (m: RegExpMatchArray) => string | false) => { const m = out.title.match(re); if (!m) return; const said = use(m); if (!said) return; out.found.push(said); out.title = out.title.replace(m[0], ' '); };
  const minutes = (n: number) => { if (n < 5 || n > 600) return false; out.minutes = n; return n < 60 ? `${n} min` : `${Math.floor(n / 60)} h${n % 60 ? ` ${n % 60} min` : ''}`; };
  take(/(?:^|\s)(\d{1,2})\s?h(?:ours?|rs?)?\s?(\d{1,2})?\s?(?:m|min)?(?=\s|$)/i, m => minutes(+m[1] * 60 + +(m[2] ?? 0)));
  if (!out.minutes) take(/(?:^|\s)(\d{1,3})\s?(?:m|min|mins|minutes)(?=\s|$)/i, m => minutes(+m[1]));
  take(/(?:^|\s)(?:at\s)?([01]?\d|2[0-3]):([0-5]\d)(?=\s|$)/i, m => (out.time = `${m[1].padStart(2, '0')}:${m[2]}`));
  if (!out.time) take(/(?:^|\s)(?:at\s)?(1[0-2]|[1-9])\s?(am|pm)(?=\s|$)/i, m => (out.time = `${String(+m[1] % 12 + (m[2].toLowerCase() === 'pm' ? 12 : 0)).padStart(2, '0')}:00`));
  take(/(?:^|\s)p([0-2])(?=\s|$)/i, m => { out.priority = +m[1]; return `P${m[1]}`; });
  out.title = out.found.length ? out.title.replace(/\s+/g, ' ').trim() : raw;
  return out.title.length >= 4 ? out : { title: raw, found: [] };
}
/** Large type only while it fits: long titles and long words step down. */
export const fit = (s: string) => { const w = Math.max(...s.split(/\s+/).map(x => x.length)), n = s.length; return n <= 34 && w <= 12 ? 'text-5xl md:text-6xl' : n <= 60 && w <= 15 ? 'text-4xl md:text-5xl' : n <= 100 && w <= 20 ? 'text-3xl md:text-4xl' : 'text-2xl md:text-3xl'; };
