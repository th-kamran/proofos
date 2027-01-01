// A stand-in for Neon Auth on this computer, for tests. Neon Auth is a hosted Better Auth, so this runs the same software with the same address layout and cookie names.
import { createServer } from 'node:http';
import { betterAuth } from 'better-auth';
import { memoryAdapter } from 'better-auth/adapters/memory';
import { toNodeHandler } from 'better-auth/node';
import { emailOTP } from 'better-auth/plugins';

export async function startNeonAuth(port = 0, trustedOrigins = ['http://localhost:4330']) {
  const codes = new Map<string, string>(), state = { down: false, calls: 0 }; // codes are collected here instead of being emailed
  let handle: ReturnType<typeof toNodeHandler>;
  const server = createServer((req, res) => {
    state.calls++;
    if (state.down) { res.writeHead(503).end('{}'); return; }
    if (req.url?.startsWith('/codes/')) { res.end(codes.get(decodeURIComponent(req.url.slice(7))) ?? ''); return; }
    handle(req, res);
  });
  await new Promise<void>(ok => server.listen(port, '127.0.0.1', ok));
  const at = `http://127.0.0.1:${(server.address() as { port: number }).port}`, db = { user: [] as any[], session: [] as any[], account: [] as any[], verification: [] as any[] };
  const auth = betterAuth({
    baseURL: at, basePath: '/neondb/auth', secret: 'only-for-tests-'.repeat(3), trustedOrigins, database: memoryAdapter(db), telemetry: { enabled: false }, logger: { disabled: true }, rateLimit: { enabled: false },
    emailAndPassword: { enabled: true, revokeSessionsOnPasswordReset: true }, advanced: { cookiePrefix: 'neon-auth', useSecureCookies: true },
    plugins: [emailOTP({ expiresIn: 300, sendVerificationOTP: async ({ email, otp, type }) => { codes.set(`${type}:${email}`, otp); } })],
  });
  handle = toNodeHandler(auth);
  return { url: `${at}/neondb/auth`, codes, db, state, stop: () => new Promise<void>(ok => { server.closeAllConnections(); server.close(() => ok()); }) };
}
// Run on its own for the browser tests: node tests/help/neon-auth.ts 4399 http://localhost:4398
if (process.argv[1]?.replaceAll('\\', '/').endsWith('tests/help/neon-auth.ts')) console.log('Stand-in for Neon Auth at', (await startNeonAuth(+process.argv[2], [process.argv[3]])).url);
