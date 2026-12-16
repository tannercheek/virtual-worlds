#!/usr/bin/env node
/*
 * Builds the Virtual Worlds site into one folder, exactly as GitHub Pages publishes it.
 *
 * - Plain worlds (an HTML file, or a folder without a package.json) are copied as they are.
 * - A world folder with a package.json is a built world: it's installed, its checks run
 *   (`typecheck` and `test`, if it has them), it's built with `npm run build`, and its
 *   dist/ folder is published in its place. Its source files are not published.
 *
 *   node scripts/build-site.mjs                  what the publish workflow runs
 *   node scripts/build-site.mjs --quick          skip the checks, and installs that are done
 *   node scripts/build-site.mjs --out <folder>   where to put the site (default: _site)
 *
 * Plain Node, no packages, so it runs anywhere Node does.
 */
import { execFileSync } from 'node:child_process';
import { existsSync } from 'node:fs';
import { cp, mkdir, readdir, rm, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = fileURLToPath(new URL('..', import.meta.url));
const args = process.argv.slice(2);
const quick = args.includes('--quick');
const outIndex = args.indexOf('--out');
const OUT = path.resolve(outIndex >= 0 ? args[outIndex + 1] : path.join(ROOT, '_site'));

// Never published: tooling, and anything that isn't part of the site.
const SKIP_AT_TOP = new Set(['.git', '.github', '_site', 'scripts', 'worlds']);
const SKIP_ANYWHERE = new Set(['node_modules', '.DS_Store', '.git']);

// Marks a folder this script made, so it only ever deletes its own output.
const MARKER = '.virtual-worlds-site';

async function clearOutput() {
  const root = path.resolve(ROOT);
  if (OUT === root || root.startsWith(OUT + path.sep)) {
    throw new Error(`Refusing to build into ${OUT}, which holds the site's own files.`);
  }
  if (existsSync(OUT)) {
    const entries = await readdir(OUT);
    if (entries.length > 0 && !entries.includes(MARKER)) {
      throw new Error(`${OUT} already has files that this script didn't make. Pick another --out.`);
    }
    await rm(OUT, { recursive: true });
  }
  await mkdir(OUT, { recursive: true });
  await writeFile(path.join(OUT, MARKER), 'Built by scripts/build-site.mjs. Safe to delete.\n');
}

function copy(from, to) {
  return cp(from, to, {
    recursive: true,
    filter: (source) => !SKIP_ANYWHERE.has(path.basename(source)) && path.resolve(source) !== OUT,
  });
}

function npm(cwd, ...command) {
  console.log(`\n> ${path.relative(ROOT, cwd)}: npm ${command.join(' ')}`);
  execFileSync('npm', command, { cwd, stdio: 'inherit' });
}

async function buildWorld(name, folder) {
  if (!quick || !existsSync(path.join(folder, 'node_modules'))) npm(folder, 'ci');
  if (!quick) {
    npm(folder, 'run', 'typecheck', '--if-present');
    npm(folder, 'run', 'test', '--if-present');
  }
  npm(folder, 'run', 'build');
  const dist = path.join(folder, 'dist');
  if (!existsSync(path.join(dist, 'index.html'))) {
    throw new Error(`worlds/${name} built, but there's no dist/index.html to publish.`);
  }
  await copy(dist, path.join(OUT, 'worlds', name));
}

await clearOutput();

for (const entry of await readdir(ROOT, { withFileTypes: true })) {
  if (SKIP_AT_TOP.has(entry.name) || SKIP_ANYWHERE.has(entry.name)) continue;
  await copy(path.join(ROOT, entry.name), path.join(OUT, entry.name));
}

const built = [];
for (const entry of await readdir(path.join(ROOT, 'worlds'), { withFileTypes: true })) {
  const source = path.join(ROOT, 'worlds', entry.name);
  if (SKIP_ANYWHERE.has(entry.name)) continue;
  if (entry.isDirectory() && existsSync(path.join(source, 'package.json'))) {
    await buildWorld(entry.name, source);
    built.push(entry.name);
  } else {
    await copy(source, path.join(OUT, 'worlds', entry.name));
  }
}

console.log(`\nSite built in ${OUT}${built.length ? ` (built worlds: ${built.join(', ')})` : ''}.`);
