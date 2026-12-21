import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const tsFile = resolve(root, 'src', 'i18n', 'translations.ts');

const hash = () => createHash('sha256').update(readFileSync(tsFile, 'utf8')).digest('hex');

test('i18n parity: en/ar have every fa key and no orphans', () => {
  const res = spawnSync(process.execPath, ['scripts/i18n-sync.mjs', '--check'], {
    cwd: root,
    encoding: 'utf8',
    timeout: 120_000,
  });
  const out = `${res.stdout ?? ''}${res.stderr ?? ''}`;
  assert.equal(
    res.status,
    0,
    `i18n check failed (exit ${res.status}). Run \`npm run i18n:sync\`.\n${out}`
  );
  assert.match(out, /i18n check OK/);
});

test('i18n sync is idempotent (re-sync with no API changes nothing)', () => {
  const before = hash();
  const res = spawnSync(process.execPath, ['scripts/i18n-sync.mjs', '--no-api'], {
    cwd: root,
    encoding: 'utf8',
    timeout: 120_000,
  });
  const out = `${res.stdout ?? ''}${res.stderr ?? ''}`;
  assert.equal(res.status, 0, `sync failed:\n${out}`);
  assert.equal(hash(), before, 're-sync must be a byte-stable no-op when nothing is missing');
});
