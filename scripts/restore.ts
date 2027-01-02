// Usage: npm run restore -- proofos-backup.jsonl.gz      a file on this computer
//        npm run restore -- 2027-01-31                    a day, read from the storage in AWS_ENDPOINT_URL_S3
//        npm run restore                                  shows which days there are
// It fills the database in DATABASE_URL, which has to be empty.
import { existsSync, readFileSync } from 'node:fs';
import { restore } from '../lib/backup.ts';
import { getDb, migrate } from '../lib/db.ts';
import { get, list, remote } from '../lib/store.ts';
process.on('uncaughtException', e => { console.error(e.message); process.exit(1); });
const what = process.argv[2];
if (!what) { console.log(remote() ? (await list('backups/')).map(k => k.slice(8, 18)).join('\n') || 'There is no backup yet.' : 'Name a file, or set the storage settings to see the backups there.'); process.exit(0); }
const zip = existsSync(what) ? new Uint8Array(readFileSync(what)) : await get(`backups/${what}.jsonl.gz`); if (!zip) { console.error('That backup could not be found.'); process.exit(1); }
const db = await getDb(); await migrate(db); console.log(`${await restore(db, zip)} rows were read back.`); process.exit(0);
