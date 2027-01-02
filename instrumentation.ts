import type { Instrumentation } from 'next';
/** Called for every error on the server: pages, operations and addresses. */
export const onRequestError: Instrumentation.onRequestError = async (error, request, context) => {
  if (process.env.NEXT_RUNTIME !== 'nodejs') return; const { noteProblem } = await import('./lib/problems.ts');
  await noteProblem(`${context.routeType} ${context.routePath} ${request.method}`, error); // the pattern of the address, not the address: a private link is a secret
};
