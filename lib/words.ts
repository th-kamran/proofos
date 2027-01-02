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

/* What a title says about its area. The more words of an area it contains, the surer the guess. */
const AREAS = {
  business: /\b(customers?|clients?|suppliers?|orders?|sales?|sell(?:ing)?|invoices?|brand|website|landing|products?|samples?|pric(?:e|es|ing)|costs?|cost sheet|marketing|ads?|campaign|reels?|posts?|content|pitch|offers?|proposal|shipping|deliver(?:y|ies)|stock|inventory|business|startup|store|shop|logo|packaging|fabric|hoodies?|t-?shirts?|meeting|revenue|leads?|photoshoot|founder|investors?)\b/gi,
  health: /\b(work ?outs?|gym|run|running|jog(?:ging)?|walk(?:ing)?|push(?:-| )?(?:ups?|day)|pull(?:-| )?(?:ups?|day)|leg(?:s| day)|squats?|plank|stretch(?:ing)?|yoga|swim(?:ming)?|football|cricket|basketball|futsal|cycling|cardio|sleep|nap|meals?|breakfast|lunch|dinner|water|protein|vegetables|skin ?care|shower|brush|doctor|dentist)\b/gi,
  discipline: /\b(clean(?:ing)?|tidy|room|laundry|dishes|meditat(?:e|ion)|journal(?:ing)?|diary|phone|screen ?time|no (?:social|phone|instagram|tiktok|youtube|games?)|wake(?: up)?|bed by|pray(?:er)?|plan (?:tomorrow|the day|my day|the week)|organi[sz]e)\b/gi,
  academics: /\b(solve|numericals?|problems?|physics|chem(?:istry)?|math(?:s|ematics)?|biology|botany|zoology|english|nepali|account(?:s|ing|ancy)?|economics|computer|social studies|chapters?|revis(?:e|ion)|notes?|essay|exams?|past papers?|papers?|homework|assignments?|lectures?|class|formulas?|derivations?|theorems?|study|test|lab|practicals?|questions?|exercise \d[\d.]*|read|reading|pages?|vocabulary|grammar|integration|vectors?|thermodynamics|syllabus|project work|school|college|teacher|memori[sz]e)\b/gi,
} as const;
export type Area = keyof typeof AREAS;
export function areaOf(title: string): Area | null {
  const found = (Object.keys(AREAS) as Area[]).map(a => [a, title.match(AREAS[a])?.length ?? 0] as const).sort((a, b) => b[1] - a[1]);
  return found[0][1] ? found[0][0] : null;
}
/** The goal a title belongs to, when both use the same name, like a brand or a person. */
export function goalOf<G extends { label: string }>(title: string, goals: G[]): G | undefined {
  const names = (s: string) => s.replace(/^[^:]*: /, '').split(/[^\p{L}\p{N}]+/u).slice(1).filter(w => w.length > 2 && /^\p{Lu}/u.test(w)).map(w => w.toLowerCase()), words = new Set(title.toLowerCase().split(/[^\p{L}\p{N}]+/u));
  return goals.find(g => names(g.label).some(n => words.has(n)));
}
const AMOUNT = /\d|\b(one|two|three|four|five|six|seven|eight|nine|ten|twelve|fifteen|twenty|thirty|fifty|hundred|all|every|whole|entire)\b/i;
/** Verbs that can go on for ever, things that are finished at some point, and words that never say when. */
const OPEN = /^(study|learn|practi[cs]e|revise|review|prepare|research|look (?:at|into)|do|read|go through|go over)\b/i, THING = /\b(chapters?|pages?|papers?|essays?|assignments?|homework|exercises?|lessons?|worksheets?|quiz(?:zes)?|summary|draft|report|form)\b/i, NEVER = /^(work(?:ing)? on|improve|think|continue|start|focus on|get better|(?:study|prepare|revise|practi[cs]e|learn) for)\b/i;
/** Study and business work has to end in something that can be shown. "Study physics" never does; "Solve 20 numericals" and "Read the next chapter" do. */
export const isVague = (title: string, area: string) => { const t = title.trim(); return (area === 'academics' || area === 'business') && !AMOUNT.test(t) && (NEVER.test(t) || (OPEN.test(t) && !THING.test(t)) || t.split(/\s+/).length < 2); };
