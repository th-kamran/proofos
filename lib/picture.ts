// Draws the pictures for sharing: the year, a month or a day, as one image in the size of an Instagram story or post.
import type { State } from './labels.ts';

/** `rest`: a day off that was declared. `none`: a day without a plan. `ahead`: a day still to come. */
export type Mark = 'victory' | 'partial' | 'missed' | 'open' | 'rest' | 'none' | 'ahead';
export type Figure = { value: string; label: string };
type Grid = { title: string; marks: Mark[]; lead: number; now: number; figures: Figure[] }; // `lead`: empty places before the first day, so weekdays line up
export type Picture = ({ kind: 'year' } & Grid) | ({ kind: 'month' } & Grid) | { kind: 'day'; title: string; tasks: { text: string; weight: number; state: State; fill: number }[]; figures: Figure[] };
export type Look = Record<'board' | 'raise' | 'line' | 'faint' | 'soft' | 'chalk' | 'now', string>;
export const WIDTH = 1080, SIZES = { story: 1920, post: 1350 } as const;
export type Size = keyof typeof SIZES;
const SIDE = 72, ROOM = WIDTH - 2 * SIDE, FREE = { story: [290, 1530], post: [76, 1274] } as const; // Instagram covers the top and the bottom of a story with its own buttons

export function paint(ctx: CanvasRenderingContext2D, pic: Picture, size: Size, look: Look, font: string, line = '') {
  let seed = 11; const rnd = () => (seed = seed * 16807 % 2147483647) / 2147483647;
  const [top, end] = FREE[size];
  ctx.fillStyle = look.board; ctx.fillRect(0, 0, WIDTH, SIZES[size]); ctx.textBaseline = 'alphabetic';

  const face = (px: number, weight = 440, narrow = false) => { ctx.font = `${weight} ${px}px ${font}`; (ctx as { fontStretch?: string }).fontStretch = narrow ? 'condensed' : 'normal'; };
  /** Writes one line, smaller if it would not fit. Returns its size. */
  const write = (s: string, x: number, y: number, px: number, o: { weight?: number; narrow?: boolean; color?: string; max?: number; align?: CanvasTextAlign } = {}) => {
    face(px, o.weight, o.narrow); const w = ctx.measureText(s).width, fit = o.max && w > o.max ? px * o.max / w : px;
    face(fit, o.weight, o.narrow); ctx.fillStyle = o.color ?? look.chalk; ctx.textAlign = o.align ?? 'left'; ctx.fillText(s, x, y); return fit;
  };
  const wrap = (s: string, px: number, max: number) => { face(px); const out = ['']; for (const w of s.split(' ')) { const next = `${out.at(-1)} ${w}`.trim(); if (out.at(-1) && ctx.measureText(next).width > max) out.push(w); else out[out.length - 1] = next; } return out; };
  /** Strokes of chalk, a little different every time, as if each block was shaded by hand. */
  const chalk = (x: number, y: number, w: number, h: number, upTo = 1) => {
    const unit = Math.max(6.4, Math.min(w, h) / 9), run = h * .8; ctx.save(); ctx.beginPath(); ctx.rect(x, y, w * upTo, h); ctx.clip(); ctx.strokeStyle = look.chalk; ctx.lineCap = 'round';
    for (let at = -run; at < w + unit; at += unit * (.86 + rnd() * .28)) { ctx.globalAlpha = .74 + rnd() * .26; ctx.lineWidth = unit * (.26 + rnd() * .16); ctx.beginPath(); ctx.moveTo(x + at, y + h); ctx.quadraticCurveTo(x + at + run * (.47 + rnd() * .06), y + h * .49, x + at + run, y); ctx.stroke(); }
    ctx.restore();
  };
  const frame = (x: number, y: number, w: number, h: number, color: string, thick: number) => { ctx.strokeStyle = color; ctx.lineWidth = thick; ctx.strokeRect(x + thick / 2, y + thick / 2, w - thick, h - thick); };
  /** One day or one task, on whole pixels so that its edges are sharp. `note`: a number in its corner. */
  const block = (left: number, high: number, wide: number, tall: number, s: Mark | State, fill = 0, note = '') => {
    const x = Math.round(left), y = Math.round(high), w = Math.round(left + wide) - x, h = Math.round(high + tall) - y, thick = Math.max(3, Math.min(7, Math.round(Math.min(w, h) / 17))), inside = (part = 1) => chalk(x + thick / 2, y + thick / 2, w - thick, h - thick, part);
    if (s === 'ahead') { ctx.fillStyle = look.raise; ctx.fillRect(x, y, w, h); }
    else if (s === 'none') { ctx.fillStyle = look.faint; ctx.beginPath(); ctx.arc(x + w / 2, y + h / 2, Math.max(3.5, Math.min(w, h) / 13), 0, 7); ctx.fill(); }
    else if (s === 'rest') { ctx.fillStyle = look.faint; ctx.fillRect(x + Math.round(w * .24), y + Math.round(h / 2 - thick / 2), Math.round(w * .52), thick); }
    else if (s === 'victory' || s === 'verified') { ctx.fillStyle = look.chalk; ctx.fillRect(x, y, w, h); }
    else if (s === 'partial' || s === 'completed') { inside(); frame(x, y, w, h, look.chalk, thick); }
    else if (s === 'missed') { ctx.save(); ctx.beginPath(); ctx.rect(x, y, w, h); ctx.clip(); ctx.strokeStyle = look.faint; ctx.lineWidth = thick * .8; ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + w, y + h); ctx.stroke(); ctx.restore(); frame(x, y, w, h, look.line, thick); }
    else { if (fill > .02) inside(Math.min(1, fill)); frame(x, y, w, h, s === 'planned' ? look.faint : look.chalk, thick); }
    if (!note || s === 'none' || s === 'rest') return;
    if (s === 'partial' || s === 'missed') { ctx.fillStyle = look.board; ctx.fillRect(x + thick, y + thick, 50, 42); }
    write(note, x + 15, y + 39, 31, { weight: 600, color: s === 'victory' ? look.board : s === 'ahead' || s === 'missed' ? look.faint : look.chalk });
  };

  /* The same three columns carry the map above and the figures below. */
  const gap = 5, wide = 18, cell = (ROOM - 18 * gap - 2 * wide) / 21, third = 7 * cell + 6 * gap, column = (i: number) => SIDE + i * (third + wide);
  const legend: [string, Mark | State][] = pic.kind === 'day' ? [['Verified', 'verified'], ['Claimed', 'completed'], ['Not done', 'planned']] : ([['Victory', 'victory'], ['Partial', 'partial'], ['Missed', 'missed'], ['Day off', 'rest'], ['No plan', 'none']] as [string, Mark][]).filter(l => pic.marks.includes(l[1]));
  const head = (() => { face(200, 700, true); const px = Math.min(pic.kind === 'year' ? 262 : 226, 200 * ROOM / ctx.measureText(pic.title).width); return { px, high: px * .72, low: /[gjpqy]/.test(pic.title) ? px * .17 : 0 }; })();
  const rows = pic.kind === 'year' ? Math.ceil((pic.lead + pic.marks.length) / 21) : pic.kind === 'month' ? Math.ceil((pic.lead + pic.marks.length) / 7) : 0, big = (ROOM - 6 * 12) / 7;
  const labels = pic.figures.map(f => wrap(f.label, 31, third - 8)), deep = Math.max(0, ...labels.map(l => l.length));
  const words = head.high + head.low + (line ? 62 : 0) + 44 + (pic.figures.length ? 62 + 64 + deep * 37 + 6 : 0) + (legend.length ? 52 + 26 : 0), left = end - top - words; // the blocks take what the words leave, so nothing is ever cut off
  const high = pic.kind === 'year' ? Math.min(cell, (left + gap) / rows - gap) : pic.kind === 'month' ? Math.min(big, (left - 56 + 12) / rows - 12) : 0, body = pic.kind === 'year' ? rows * (high + gap) - gap : pic.kind === 'month' ? 56 + rows * (high + 12) - 12 : Math.min(780, left);
  let y = top + Math.max(0, (left - body) / 2);

  y += head.high; write(pic.title, SIDE, y, head.px, { weight: 700, narrow: true });
  y += head.low; if (line) { y += 62; write(line, SIDE, y - 10, 46, { color: look.soft, max: ROOM }); }
  y += 44;
  if (pic.kind === 'day') {
    const space = 14, unit = (body - space * (pic.tasks.length - 1)) / Math.max(9, pic.tasks.reduce((a, t) => a + Math.max(1.6, t.weight), 0));
    for (const t of pic.tasks) {
      const h = Math.max(1.6, t.weight) * unit, px = Math.min(54, h * .5), solid = t.state === 'verified', wide = ROOM - 64; block(SIDE, y, ROOM, h, t.state, t.fill);
      face(px, 640); const w = Math.min(wide, ctx.measureText(t.text).width), at = y + h / 2; if (!solid) { ctx.fillStyle = look.board; ctx.fillRect(SIDE + 18, at - px * .66, w + 28, px * 1.32); }
      write(t.text, SIDE + 32, at + px * .34, px, { weight: 640, color: solid ? look.board : t.state === 'planned' || t.state === 'missed' ? look.soft : look.chalk, max: wide }); y += h + space;
    }
    y -= space;
  } else {
    const year = pic.kind === 'year', c = year ? cell : big, g = year ? gap : 12, cols = year ? 21 : 7;
    if (!year) { 'SMTWTFS'.split('').forEach((d, i) => write(d, SIDE + i * (big + g) + big / 2, y + 26, 31, { color: look.soft, align: 'center' })); y += 56; }
    pic.marks.forEach((m, i) => {
      const at = pic.lead + i, col = at % cols, x = SIDE + col * (c + g) + (year ? Math.floor(col / 7) * (wide - gap) : 0), yy = y + Math.floor(at / cols) * (high + g); block(x, yy, c, high, m, 0, year ? '' : String(i + 1));
      if (i === pic.now) { const o = year ? 4 : 7, l = Math.round(x), t = Math.round(yy); frame(l - o, t - o, Math.round(x + c) - l + 2 * o, Math.round(yy + high) - t + 2 * o, look.now, o); }
    });
    y += rows * (high + g) - g;
  }
  if (pic.figures.length) { y += 62 + 64; pic.figures.forEach((f, i) => { write(f.value, column(i), y, 92, { weight: 680, narrow: true, max: third }); labels[i].forEach((l, n) => write(l, column(i), y + 42 + n * 37, 31, { color: look.soft })); }); y += deep * 37 + 6; }
  if (legend.length) { y += 52 + 26; let x = SIDE; for (const [name, s] of legend) { block(x, y - 26, 28, 28, s); write(name, x + 42, y - 2, 31, { color: look.soft }); x += 42 + ctx.measureText(name).width + 44; } }
}
