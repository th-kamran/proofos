// Nepali calendar dates (Bikram Sambat) next to the ones the app calculates with. Only used on the server.
import Nepali from 'nepali-date-converter';
import { isDay } from './dates.ts';
export const BS_MONTHS = ['Baisakh', 'Jestha', 'Asar', 'Shrawan', 'Bhadra', 'Asoj', 'Kartik', 'Mangsir', 'Poush', 'Magh', 'Falgun', 'Chaitra'];
const make = ((Nepali as unknown as { default?: typeof Nepali }).default ?? Nepali) as typeof Nepali, two = (n: number) => String(n).padStart(2, '0');
export type BS = { y: number; m: number; d: number };
/** From "2027-01-02" to 18 Poush 2083. Nothing for dates outside the table the calendar is published for. */
export function toBS(k: string): BS | null { try { const [y, m, d] = k.split('-').map(Number), n = new make(new Date(y, m - 1, d, 12)); return { y: n.getYear(), m: n.getMonth() + 1, d: n.getDate() }; } catch { return null; } }
export function fromBS({ y, m, d }: BS): string | null {
  try { const a = new make(y, m - 1, d).toJsDate(), k = `${a.getFullYear()}-${two(a.getMonth() + 1)}-${two(a.getDate())}`, back = toBS(k); return isDay(k) && back?.y === y && back.m === m && back.d === d ? k : null; } catch { return null; }
}
export const niceBS = (k: string, year = true) => { const b = toBS(k); return b ? `${b.d} ${BS_MONTHS[b.m - 1]}${year ? ` ${b.y}` : ''}` : ''; };
