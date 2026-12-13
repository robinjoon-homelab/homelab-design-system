import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { copyFile, mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { getSystems, readJson, writeJson } from './systems.mjs';

const root = await readJson('package.json');
const npm = (cwd, ...args) => execFileSync(process.execPath, [process.env.npm_execpath, ...args], {
  cwd, encoding: 'utf8', env: { ...process.env, npm_config_update_notifier: 'false' },
});
const digest = async file => createHash('sha256').update(await readFile(file)).digest('hex');

async function pack({ id, name, label, version }, stage) {
  const src = join('systems', id, 'dist');
  const release = await readJson(join(src, 'release.json'));
  assert.equal(release.systemId, id);
  assert.equal(release.name, name);
  assert.equal(release.version, version);
  await mkdir(join(stage, 'dist'));
  const exports = { '.': './dist/index.js', './flow': './dist/flow.js' };
  const files = [...Object.keys(release.sha256), 'release.json'];
  for (const file of files) {
    if (!/^[a-zA-Z0-9_.-]+$/.test(file) || file.startsWith('.')) throw Error('Invalid asset: ' + file);
    if (file !== 'release.json') assert.equal(await digest(join(src, file)), release.sha256[file]);
    if (/\.(css|json)$/.test(file)) exports['./' + file] = './dist/' + file;
    await copyFile(join(src, file), join(stage, 'dist', file));
  }
  exports['./theme.css'] = './dist/' + id + '.css';
  await writeJson(join(stage, 'package.json'), {
    name, version, description: label + ' UI', type: 'module', license: root.license,
    repository: root.repository, customElements: 'dist/custom-elements.json', exports,
  });
  await writeFile(join(stage, 'README.md'), '# ' + label + '\n\n' +
    '브라우저에서 ' + name + ' 모듈과 ' + name + '/theme.css를 함께 불러온다. .hl-theme 영역에 적용된다.\n\n' +
    '편집기용 속성은 dist/catalog.json에서 확인한다.\n');
  const out = resolve('artifacts/packages', id);
  await mkdir(out, { recursive: true });
  const [record] = JSON.parse(npm(stage, 'pack', '--json', '--ignore-scripts', '--pack-destination', out));
  const expected = ['README.md', 'package.json', ...files.map(file => 'dist/' + file)];
  assert.deepEqual(record.files.map(file => file.path).sort(), expected.sort());
  const path = join(out, record.filename);
  const sha256 = await digest(path);
  await writeFile(path + '.sha256', sha256 + '  ' + record.filename + '\n');
  console.log(id, path, sha256);
  return { id, label, name, version, path: 'packages/' + id + '/' + record.filename, sha256 };
}

const systems = [];
for (const system of await getSystems(process.argv[2])) {
  const stage = await mkdtemp(join(tmpdir(), 'design-pack-'));
  try {
    systems.push(await pack(system, stage));
  } finally {
    await rm(stage, { recursive: true, force: true });
  }
}
const registryPath = 'artifacts/registry.json';
if (process.argv[2]) {
  const previous = await readJson(registryPath).catch(error => {
    if (error.code !== 'ENOENT') throw error;
    return { systems: [] };
  });
  systems.push(...previous.systems.filter(system => system.id !== process.argv[2]));
  systems.sort((a, b) => a.id < b.id ? -1 : 1);
}
await writeJson(registryPath, { schemaVersion: 1, systems });
