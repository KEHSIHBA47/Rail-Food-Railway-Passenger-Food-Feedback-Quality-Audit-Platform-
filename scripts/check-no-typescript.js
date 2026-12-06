// Verifies the project contains no TypeScript files (project requirement: JavaScript only).
// Usage: npm run check:no-ts
import { readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';

const SKIP = new Set(['node_modules', 'dist', '.git', '.next', 'out']);
const found = [];

function walk(dir) {
  for (const name of readdirSync(dir)) {
    if (SKIP.has(name)) continue;
    const full = join(dir, name);
    if (statSync(full).isDirectory()) walk(full);
    else if (/\.(ts|tsx|mts|cts)$/.test(name)) found.push(full);
  }
}

walk(process.cwd());
if (found.length) {
  console.error('TypeScript files found:\n' + found.join('\n'));
  process.exit(1);
}
console.log('OK: no TypeScript files in the project.');
