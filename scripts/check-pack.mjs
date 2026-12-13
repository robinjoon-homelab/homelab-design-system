import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';

const npm = (cwd, ...args) => execFileSync(process.execPath, [process.env.npm_execpath, ...args], {
  cwd, encoding: 'utf8', env: { ...process.env, npm_config_update_notifier: 'false' },
});
const pkg = JSON.parse(await readFile('package.json', 'utf8'));
const release = JSON.parse(await readFile('dist/release.json', 'utf8'));
const out = resolve('artifacts');
await mkdir(out, { recursive: true });
const [packed] = JSON.parse(npm(process.cwd(), 'pack', '--json', '--ignore-scripts', '--pack-destination', out));
assert.equal(packed.name, release.name);
assert.equal(packed.version, release.version);
const expected = new Set(['package.json', 'README.md', 'dist/release.json',
  ...Object.keys(release.sha256).map(name => 'dist/' + name)]);
assert.deepEqual(new Set(packed.files.map(file => file.path)), expected, 'Check files in the tarball');

// Exercise the consumer paths outside this checkout, without the registry or any install hooks.
const consumer = await mkdtemp(join(tmpdir(), 'homelab-ui-'));
try {
  await verifyInstall(consumer);
} finally {
  await rm(consumer, { recursive: true, force: true });
}
console.log('Verified offline install: artifacts/' + packed.filename);

async function verifyInstall(consumer) {
  await writeFile(join(consumer, 'package.json'), '{"private":true,"type":"module"}');
  npm(consumer, 'install', '--offline', '--no-fund', '--no-audit', '--ignore-scripts', join(out, packed.filename));
  const dir = join(consumer, 'node_modules', pkg.name);
  for (const [file, hash] of Object.entries(release.sha256)) {
    const bytes = await readFile(join(dir, 'dist', file));
    assert.equal(createHash('sha256').update(bytes).digest('hex'), hash, file);
  }
  const test = `
    import { validateNode } from '${pkg.name}/flow';
    for (const name of ${JSON.stringify(Object.keys(pkg.exports))}) {
      import.meta.resolve(name.replace(/^\\./, '${pkg.name}'));
    }
    validateNode({ id: 'finish', component: 'wa-button', props: { size: 's' }, text: '편집 마치기' });
  `;
  execFileSync(process.execPath, ['--input-type=module', '-e', test], { cwd: consumer });
}
