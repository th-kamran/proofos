import type { NextConfig } from 'next';
const headers = [{ key: 'X-Content-Type-Options', value: 'nosniff' }, { key: 'Referrer-Policy', value: 'same-origin' }, { key: 'X-Robots-Tag', value: 'noindex' }];
const dev = process.env.NODE_ENV === 'development';
/** The drawing board may also show web pages put on it, open shape libraries, and fetch a font for Chinese characters, which is too large to carry along. All other pages may only load things from this site and only talk to it. So even a script that got in somehow could not send records anywhere. */
const policy = (talk = '', frames = "'none'", fonts = '') => [{ key: 'Content-Security-Policy', value: `default-src 'self'; script-src 'self' 'unsafe-inline' 'wasm-unsafe-eval'${dev ? " 'unsafe-eval'" : ''}; style-src 'self' 'unsafe-inline'; img-src 'self' blob: data:; font-src 'self' data:${fonts}; connect-src 'self' blob: data:${dev ? ' ws:' : ''}${talk}; worker-src 'self' blob:; frame-src ${frames}; frame-ancestors 'none'; object-src 'none'; base-uri 'self'; form-action 'self'` }];
export default {
  serverExternalPackages: ['@electric-sql/pglite', 'pg'],
  outputFileTracingExcludes: { '/**': ['node_modules/@electric-sql/**'] }, // the embedded database is only for local use
  experimental: { serverActions: { bodySizeLimit: '4.3mb' }, agentUpgrade: false },
  turbopack: { root: import.meta.dirname },
  poweredByHeader: false,
  devIndicators: false,
  agentRules: false, // do not let the dev server write instruction files into the project
  // Headers set here replace the ones a route sets, and uploaded files under /api need their own, stricter policy.
  headers: async () => [{ source: '/:path*', headers }, { source: '/((?!api/).*)', headers: policy() }, { source: '/goals/:id/plan', headers: policy(' https://libraries.excalidraw.com', 'https:', ' https://esm.sh') }, { source: '/sw.js', headers: [{ key: 'Cache-Control', value: 'no-cache' }] }, { source: '/excalidraw/:path*', headers: [{ key: 'Cache-Control', value: 'public, max-age=31536000, immutable' }] }],
} satisfies NextConfig;
