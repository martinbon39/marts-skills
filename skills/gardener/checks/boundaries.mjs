#!/usr/bin/env node
// Import-graph check for TS/JS, zero dependencies. Config (boundaries.json):
//   { "scan": ["src/"], "aliases": { "@/": "src/" }, "layers": { "<name>": { "paths": ["src/x.ts", "src/dir/", "src/*.util.ts"], "may_import": ["<name>", ...] } } }
// Layers match in order, first wins (list specific files before a catch-all dir). A file may import its own layer and
// the layers it lists. Every scanned file must belong to a layer.
import { readFileSync, existsSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { dirname, join, normalize } from 'node:path';

const cfg = JSON.parse(readFileSync(process.argv[2] ?? '.claude/checks/boundaries.json', 'utf8'));
const exts = ['.ts', '.tsx', '.mts', '.cts', '.js', '.jsx', '.mjs', '.cjs'];
const files = execFileSync('git', ['ls-files', '-z', '--cached', '--others', '--exclude-standard', '--', ...cfg.scan], { encoding: 'utf8' })
  .split('\0').filter(f => f && exts.some(e => f.endsWith(e)) && existsSync(f));

const toRe = p => new RegExp('^' + p.replace(/[.+^${}()|[\]\\]/g, '\\$&').replace(/\*\*/g, '\0').replace(/\*/g, '[^/]*').replace(/\0/g, '.*') + (p.endsWith('/') ? '' : '$'));
const layers = Object.entries(cfg.layers).map(([name, l]) => ({ name, res: l.paths.map(toRe), may: new Set([name, ...(l.may_import ?? [])]) }));
const layerOf = f => layers.find(l => l.res.some(r => r.test(f)));

const aliases = Object.entries(cfg.aliases ?? {});
const resolve = (from, spec) => {
  const alias = aliases.find(([a]) => spec.startsWith(a));
  if (!alias && !spec.startsWith('.')) return null;
  const base = alias ? normalize(alias[1] + spec.slice(alias[0].length)) : normalize(join(dirname(from), spec));
  const stem = base.replace(/\.[cm]?[jt]sx?$/, '');
  for (const c of [base, ...exts.map(e => stem + e), ...exts.map(e => join(base, 'index' + e))]) if (files.includes(c)) return c;
  return null;
};

const importRe = /(?:^|[\s;{}])(?:import|export)\s[^'"`;]*?from\s*['"]([^'"]+)['"]|(?:^|[^.\w])(?:import|require)\s*\(\s*['"]([^'"]+)['"]\s*\)|(?:^|[;{}])\s*import\s*['"]([^'"]+)['"]/gm;
const errors = [];
for (const f of files) {
  const own = layerOf(f);
  if (!own) { errors.push(`${f}: belongs to no layer — classify it in boundaries.json`); continue; }
  const src = readFileSync(f, 'utf8').replace(/\/\*[\s\S]*?\*\//g, c => c.replace(/[^\n]/g, ' ')).replace(/(^|[^:'"`\\])\/\/.*$/gm, '$1');
  for (const m of src.matchAll(importRe)) {
    const spec = m[1] ?? m[2] ?? m[3];
    const target = resolve(f, spec);
    if (!target) continue;
    const tl = layerOf(target);
    if (tl && !own.may.has(tl.name)) {
      const line = src.slice(0, m.index).split('\n').length;
      errors.push(`${f}:${line}: layer '${own.name}' may not import '${tl.name}' (${target}) — move the code, don't widen the map`);
    }
  }
}
if (errors.length) { console.log(`FAIL [boundaries] ${errors.length} violation(s):`); for (const e of errors) console.log('  ' + e); process.exit(1); }
console.log(`boundaries: ${files.length} files in ${layers.length} layers, 0 violations`);
