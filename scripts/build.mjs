import { cp, mkdir, readdir, rm } from 'node:fs/promises';
import path from 'node:path';

const root = process.cwd();
const output = path.join(root, 'dist');
const excluded = new Set([
  '.git',
  '.github',
  '.gitignore',
  'dist',
  'node_modules',
  'scripts',
  'package.json',
  'package-lock.json',
]);

await rm(output, { recursive: true, force: true });
await mkdir(output, { recursive: true });

const entries = await readdir(root, { withFileTypes: true });
for (const entry of entries) {
  if (excluded.has(entry.name)) continue;
  await cp(path.join(root, entry.name), path.join(output, entry.name), {
    recursive: true,
    preserveTimestamps: true,
  });
}

console.log('Static site copied to dist/ with original asset bytes preserved.');
