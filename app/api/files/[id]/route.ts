import { fileReply } from '@/lib/files-reply.ts';
import { currentUser } from '@/lib/session.ts';
import { openFile } from '@/lib/store.ts';
export async function GET(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const u = await currentUser(), { id } = await params; return fileReply(u && await openFile(u.id, id, new URL(req.url).searchParams.has('thumb')));
}
