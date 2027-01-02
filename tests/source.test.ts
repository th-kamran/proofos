import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
const walk = (d: string): string[] => readdirSync(d, { withFileTypes: true }).flatMap(e => e.isDirectory() ? walk(join(d, e.name)) : /\.tsx?$/.test(e.name) ? [join(d, e.name)] : []);
const files = ['app', 'components', 'lib'].flatMap(walk), source = new Map(files.map(f => [f.replaceAll('\\', '/'), readFileSync(f, 'utf8')])), client = (f: string) => /^(['"])use client\1/.test(source.get(f) ?? '');

test('pages on the server take only components from files of the browser, because calling anything else fails at run time', () => {
  const wrong: string[] = [];
  for (const [f, text] of source) if (!client(f)) for (const [, type, names, from] of text.matchAll(/import (type )?\{([^}]+)\} from '(\.{1,2}\/[^']+|@\/[^']+)'/g)) {
    const to = (from.startsWith('@/') ? from.slice(2) : join(dirname(f), from)).replaceAll('\\', '/'); assert.ok(existsSync(to), `${f} imports ${from}`);
    if (!type && client(to)) wrong.push(...names.split(',').map(n => n.trim()).filter(n => n && !n.startsWith('type ') && !/^[A-Z]/.test(n)).map(n => `${f} takes ${n} from ${to}`));
  }
  assert.deepEqual(wrong, []);
});
