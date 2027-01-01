import { cookies } from 'next/headers';
import { BOARD_COOKIE, BOARDS, type Board } from './labels.ts';
/** The chosen board comes from a cookie, so the first paint already has the right colours. */
export const boardNow = async (): Promise<Board> => { const c = (await cookies()).get(BOARD_COOKIE)?.value; return c && Object.hasOwn(BOARDS, c) ? c as Board : 'green'; };
