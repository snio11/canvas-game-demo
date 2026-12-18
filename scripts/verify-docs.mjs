import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('..', import.meta.url));
const docs = join(root, 'docs');
const errors = [];

function walk(directory) {
  const files = [];
  for (const name of readdirSync(directory)) {
    const full = join(directory, name);
    if (statSync(full).isDirectory()) files.push(...walk(full));
    else files.push(full);
  }
  return files;
}

const files = walk(docs);
const index = readFileSync(join(docs, 'index.html'), 'utf8');

for (const file of files) {
  const name = relative(docs, file).replaceAll('\\', '/');
  if (name.endsWith('.map')) errors.push(`source map present: ${name}`);
  if (name.endsWith('package.json')) errors.push(`dependency manifest present: ${name}`);
}

const referenced = [...index.matchAll(/(?:src|href)="([^"]+)"/g)].map((match) => match[1]);
for (const ref of referenced) {
  if (ref.startsWith('data:')) continue;
  if (/^(https?:)?\/\//.test(ref)) errors.push(`non-relative asset: ${ref}`);
  if (ref.startsWith('/')) errors.push(`root-absolute asset breaks Pages subpath: ${ref}`);
  const clean = ref.split('?')[0].replace(/^\.\//, '');
  if (!files.some((file) => relative(docs, file).replaceAll('\\', '/') === clean)) {
    errors.push(`missing referenced asset: ${ref}`);
  }
}

for (const file of files) {
  if (!/\.(html|js|css)$/.test(file)) continue;
  const content = readFileSync(file, 'utf8');
  if (/sourceMappingURL=/.test(content)) errors.push(`source map comment in ${relative(docs, file)}`);
  if (/https?:\/\/(?!www\.w3\.org)/.test(content)) errors.push(`external URL in ${relative(docs, file)}`);
}

const totalBytes = files.reduce((sum, file) => sum + statSync(file).size, 0);
console.log(`docs files: ${files.length}, total: ${(totalBytes / 1024).toFixed(1)} KiB`);
for (const file of files) console.log(`  ${relative(docs, file).replaceAll('\\', '/')} (${statSync(file).size} bytes)`);

if (errors.length > 0) {
  console.error('verify-docs failed:');
  for (const error of errors) console.error(`  - ${error}`);
  process.exit(1);
}
console.log('verify-docs passed: relative assets only, no source maps, no external URLs');
