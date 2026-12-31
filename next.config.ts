import type { NextConfig } from 'next';
const headers = [{ key: 'X-Content-Type-Options', value: 'nosniff' }, { key: 'Referrer-Policy', value: 'same-origin' }, { key: 'X-Robots-Tag', value: 'noindex' }];
const policy = [{ key: 'Content-Security-Policy', value: "frame-ancestors 'none'; object-src 'none'; base-uri 'self'; form-action 'self'" }];
export default {
  serverExternalPackages: ['@electric-sql/pglite', 'pg'],
  outputFileTracingExcludes: { '/**': ['node_modules/@electric-sql/**'] }, // the embedded database is only for local use
  experimental: { serverActions: { bodySizeLimit: '4.3mb' }, agentUpgrade: false },
  turbopack: { root: import.meta.dirname },
  poweredByHeader: false,
  devIndicators: false,
  agentRules: false, // do not let the dev server write instruction files into the project
  // Headers set here replace the ones a route sets, and uploaded files under /api need their own, stricter policy.
  headers: async () => [{ source: '/:path*', headers }, { source: '/((?!api/).*)', headers: policy }, { source: '/excalidraw/:path*', headers: [{ key: 'Cache-Control', value: 'public, max-age=31536000, immutable' }] }],
} satisfies NextConfig;
