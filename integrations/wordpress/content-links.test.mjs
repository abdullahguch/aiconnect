// Runs the WordPress content-links PHP unit tests (WordPress functions stubbed) from npm test.
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { test } from 'node:test';

const here = path.dirname(fileURLToPath(import.meta.url));
const script = path.join(here, 'scripts/test-content-links.php');

test('get_post content links keep booking and contact hrefs as whole fields', () => {
  const run = spawnSync('php', [script], { encoding: 'utf8' });
  assert.equal(run.status, 0, run.stdout + run.stderr);
  assert.match(run.stdout, /All content-links assertions passed/);
});
