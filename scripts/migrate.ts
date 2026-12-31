import { getDb, migrate } from '../lib/db.ts';
const applied = await migrate(await getDb());
console.log(applied.length ? `Applied: ${applied.join(', ')}` : 'Database is up to date.');
process.exit(0);
