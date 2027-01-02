import { fileReply } from '@/lib/files-reply.ts';
import { byLink, sharedFile } from '@/lib/partner.ts';
import { openFile } from '@/lib/store.ts';
/** A shared photo or file, for whoever has the link. It is not kept in any cache for long, so a link that was taken back shows nothing. */
export async function GET(req: Request, { params }: { params: Promise<{ token: string; id: string }> }) {
  const { token, id } = await params, p = await byLink(token); return fileReply(p && await sharedFile(p, id) ? await openFile(p.user_id, id, new URL(req.url).searchParams.has('thumb')) : null, 'private, max-age=300');
}
