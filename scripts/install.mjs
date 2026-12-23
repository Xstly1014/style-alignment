#!/usr/bin/env node
import { readFile, writeFile, mkdir, cp, stat } from 'node:fs/promises';
import { resolve, join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = dirname(dirname(fileURLToPath(import.meta.url)));
const skills = {
  'claude-code': ['.claude/skills/style-alignment', 'adapters/claude-code/SKILL.md'],
  codex: ['.agents/skills/style-alignment', 'adapters/codex/SKILL.md'],
  trae: ['.trae/skills/style-alignment', 'SKILL.md'],
};
const platforms = [...Object.keys(skills), 'cursor', 'agents-md'];
const start = '<!-- style-alignment:start -->';
const end = '<!-- style-alignment:end -->';

function usage() {
  console.log('Usage: style-alignment [install] <platform> [project-path]');
  console.log('Platforms: ' + [...platforms, 'all'].join(', '));
  console.log('Project path defaults to the current directory.');
}

async function copyFile(source, target) {
  await mkdir(dirname(target), { recursive: true });
  await cp(join(root, source), target, { force: true });
}

async function copyResources(target) {
  await mkdir(target, { recursive: true });
  for (const folder of ['references', 'template']) {
    await cp(join(root, folder), join(target, folder), { recursive: true, force: true });
  }
}

async function readExisting(file) {
  try { return await readFile(file, 'utf8'); }
  catch (error) {
    if (error.code === 'ENOENT') return '';
    throw error;
  }
}

async function planAgentsMd(project) {
  const file = join(project, 'AGENTS.md');
  const old = await readExisting(file);
  const content = (await readFile(join(root, 'adapters/agents-md/AGENTS.md'), 'utf8')).trimEnd();
  const newline = old.includes('\r\n') ? '\r\n' : '\n';
  const block = [start, content.replace(/\r?\n/g, newline), end].join(newline);
  const first = old.indexOf(start), last = old.indexOf(end);
  if (first !== -1 || last !== -1) {
    if (first < 0 || last < first || old.indexOf(start, first + start.length) !== -1 || old.indexOf(end, last + end.length) !== -1) {
      throw new Error('AGENTS.md has incomplete or duplicate style-alignment markers; no files were changed.');
    }
    return [file, old.slice(0, first) + block + old.slice(last + end.length)];
  }
  // Preserve all existing user-authored instructions (including whitespace).
  const separator = old && !old.endsWith(newline + newline) ? (old.endsWith(newline) ? newline : newline + newline) : '';
  return [file, old + separator + block + newline];
}

async function install(platform, project, agentsPlan) {
  if (Object.hasOwn(skills, platform)) {
    const [folder, source] = skills[platform];
    const target = join(project, folder);
    await copyFile(source, join(target, 'SKILL.md'));
    await copyResources(target);
    console.log('[OK] ' + platform + ': installed to ' + target);
    return;
  }
  const resources = join(project, '.style-alignment');
  await copyResources(resources);
  if (platform === 'cursor') {
    const file = join(project, '.cursor/rules/style-alignment.mdc');
    await copyFile('adapters/cursor/style-alignment.mdc', file);
    console.log('[OK] Cursor: installed to ' + file);
  } else {
    const [file, content] = agentsPlan;
    await writeFile(file, content, 'utf8');
    console.log('[OK] AGENTS.md: updated managed style-alignment section in ' + file);
  }
}

async function main() {
  const args = process.argv.slice(2);
  if (args[0] === 'install') args.shift();
  if (args.length === 0 || args[0] === '--help' || args[0] === '-h') { usage(); return; }
  const [platform, projectPath = '.'] = args;
  if (args.length > 2 || ![...platforms, 'all'].includes(platform)) {
    usage();
    throw new Error('Invalid arguments.');
  }
  const project = resolve(projectPath);
  const info = await stat(project);
  if (!info.isDirectory()) throw new Error('Project path is not a directory: ' + project);
  const selected = platform === 'all' ? platforms : [platform];
  // Validate existing AGENTS.md before installing any platform.
  const agentsPlan = selected.includes('agents-md') ? await planAgentsMd(project) : null;
  for (const name of selected) await install(name, project, agentsPlan);
}

main().catch(error => { console.error('Installation failed: ' + error.message); process.exitCode = 1; });
