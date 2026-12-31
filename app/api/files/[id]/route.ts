import { q } from '@/lib/db.ts';
import { currentUser } from '@/lib/session.ts';
import { IMAGE } from '@/lib/files.ts';
export async function GET(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const u = await currentUser(), { id } = await params;
  const [f] = u && /^[0-9a-f-]{36}$/.test(id) ? await q(new URL(req.url).searchParams.has('thumb') ? `select name, case when thumb is null then mime else 'image/jpeg' end as mime, coalesce(thumb, data) as data from files where user_id = $1 and id = $2` : 'select name, mime, data from files where user_id = $1 and id = $2', [u.id, id]) : [];
  if (!f) return new Response('Not found', { status: 404 });
  return new Response(new Uint8Array(f.data), { headers: {
    'Content-Type': f.mime, 'Content-Disposition': `${IMAGE.includes(f.mime) ? 'inline' : 'attachment'}; filename*=UTF-8''${encodeURIComponent(f.name)}`,
    'Content-Security-Policy': "default-src 'none'; sandbox", 'X-Content-Type-Options': 'nosniff', 'Cache-Control': 'private, max-age=31536000, immutable', Vary: 'Cookie',
  } });
}
