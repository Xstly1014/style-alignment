import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, mkdir, readFile, writeFile, readdir, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { spawnSync } from 'node:child_process';

const root = dirname(dirname(fileURLToPath(import.meta.url)));
const cli = join(root, 'scripts/install.mjs');
const skills = {
  'claude-code': '.claude/skills/style-alignment',
  codex: '.agents/skills/style-alignment',
  trae: '.trae/skills/style-alignment',
};

function run(...args) {
  return spawnSync(process.execPath, [cli, ...args], { encoding: 'utf8' });
}
function ok(result) {
  assert.equal(result.status, 0, result.stderr + result.stdout);
}
async function resources(path) {
  assert.deepEqual((await readdir(join(path, 'references'))).sort(), ['align-checklist.md', 'extract-spec.md']);
  assert.deepEqual(await readdir(join(path, 'template')), ['design-spec-template.md']);
  for (const name of ['references/align-checklist.md', 'references/extract-spec.md', 'template/design-spec-template.md']) {
    assert.deepEqual(await readFile(join(path, name)), await readFile(join(root, name)));
  }
}
async function project(t) {
  const target = await mkdtemp(join(tmpdir(), 'style-alignment-test-'));
  t.after(() => rm(target, { recursive: true, force: true }));
  return target;
}
test('all platforms install resources, preserve existing AGENTS.md and re-install idempotently', async t => {
  const dir = await project(t);
  const original = '# Existing instructions\r\nDo not change this.\r\n';
  await writeFile(join(dir, 'AGENTS.md'), original);
  ok(run('install', 'all', dir));
  for (const target of Object.values(skills)) {
    const path = join(dir, target);
    assert.match(await readFile(join(path, 'SKILL.md'), 'utf8'), /name: style-alignment/);
    await resources(path);
  }
  await resources(join(dir, '.style-alignment'));
  const cursor = await readFile(join(dir, '.cursor/rules/style-alignment.mdc'), 'utf8');
  const agents = await readFile(join(dir, 'AGENTS.md'), 'utf8');
  assert.ok(agents.startsWith(original));
  for (const file of ['references/extract-spec.md', 'references/align-checklist.md', 'template/design-spec-template.md']) {
    assert.ok(cursor.includes('.style-alignment/' + file));
    assert.ok(agents.includes('.style-alignment/' + file));
  }
  ok(run('all', dir));
  assert.equal(await readFile(join(dir, 'AGENTS.md'), 'utf8'), agents);
  for (const target of [...Object.values(skills), '.style-alignment']) await resources(join(dir, target));
});
test('each skill can install independently; Codex uses the documented directory', async t => {
  const dir = await project(t);
  for (const [platform, folder] of Object.entries(skills)) {
    ok(run(platform, dir));
    await resources(join(dir, folder));
  }
  assert.ok(!(await readdir(dir)).includes('.codex'));
});
test('malformed AGENTS.md is preserved and an all-install fails before writes', async t => {
  const dir = await project(t);
  const old = '<!-- style-alignment:start -->\nMy notes';
  await writeFile(join(dir, 'AGENTS.md'), old);
  const result = run('all', dir);
  assert.notEqual(result.status, 0);
  assert.equal(await readFile(join(dir, 'AGENTS.md'), 'utf8'), old);
  assert.deepEqual(await readdir(dir), ['AGENTS.md']);
});
test('help and bad platform handling', () => {
  ok(run('--help'));
  assert.notEqual(run('invalid').status, 0);
});
