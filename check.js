// Syntax-check every JavaScript file (server + browser modules).
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';

const roots = ['src', 'public/js', 'test', 'scripts'];
let failed = 0, count = 0;
const walk = (d) => fs.readdirSync(d, { withFileTypes: true }).flatMap((e) =>
  e.isDirectory() ? walk(path.join(d, e.name)) : e.name.endsWith('.js') ? [path.join(d, e.name)] : []);
for (const r of roots) {
  if (!fs.existsSync(r)) continue;
  for (const f of walk(r)) {
    count++;
    const res = spawnSync(process.execPath, ['--check', f], { encoding: 'utf8' });
    if (res.status !== 0) { failed++; console.error(`✗ ${f}\n${res.stderr}`); }
  }
}
console.log(failed ? `${failed} file(s) failed` : `✓ ${count} files OK`);
process.exit(failed ? 1 : 0);
