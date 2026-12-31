// File types are decided by the bytes, never by the name or what the browser claims.
export const MAX_FILE = 4_000_000;
export const IMAGE = ['image/jpeg', 'image/png', 'image/webp'];
export function sniff(b: Uint8Array): string | null {
  const at = (i: number, s: string) => [...s].every((c, j) => b[i + j] === c.charCodeAt(0));
  if (b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff) return 'image/jpeg';
  if (b[0] === 0x89 && at(1, 'PNG')) return 'image/png';
  if (at(0, 'RIFF') && at(8, 'WEBP')) return 'image/webp';
  if (at(0, '%PDF-')) return 'application/pdf';
  if (at(0, 'PK\x03\x04')) return 'application/zip'; // Word, Excel and PowerPoint files are zip archives
  try { if (b.length && !/[\0-\x08\x0e-\x1f]/.test(new TextDecoder('utf-8', { fatal: true }).decode(b))) return 'text/plain'; } catch {}
  return null;
}
