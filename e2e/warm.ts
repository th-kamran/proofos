/** The database in memory takes some seconds to start. One request that needs it, before the tests, keeps that out of the first of them. */
export default async function warm() { await fetch('http://localhost:4398/login', { headers: { cookie: 'proofos_session=made-up' } }); }
