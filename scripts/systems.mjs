import { cp, mkdir, readFile, readdir, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { components } from '../src/catalog.js';

const idPattern = /^(?!tokens$)[a-z][a-z0-9]*(?:-[a-z0-9]+)*$/;
const versionPattern = /^(0|[1-9]\d*)\.(0|[1-9]\d*)\.(0|[1-9]\d*)$/;
export const readJson = async path => JSON.parse(await readFile(path, 'utf8'));
export const writeJson = (path, value) => writeFile(path, JSON.stringify(value, null, 2) + '\n');

export function validateSystem(value, id) {
  if (!value || typeof id !== 'string' || !idPattern.test(id) || value.id !== id) {
    throw Error('Invalid system directory or id: ' + id);
  }
  if (typeof value.label !== 'string' || !value.label.trim()) throw Error('Missing label: ' + id);
  if (typeof value.version !== 'string' || !versionPattern.test(value.version)) throw Error('Invalid version: ' + id);
  if (typeof value.name !== 'string' || !/^@[a-z0-9-]+\/[a-z][a-z0-9-]*$/.test(value.name)) {
    throw Error('Invalid package name: ' + id);
  }
  const tags = value.components;
  if (!Array.isArray(tags) || !tags.length || new Set(tags).size !== tags.length ||
    tags.some(tag => typeof tag !== 'string' || !Object.hasOwn(components, tag))) {
    throw Error('Unknown, empty or duplicate component list: ' + id);
  }
  return value;
}

export async function getSystems(id, dir = 'systems') {
  if (id !== undefined && !idPattern.test(id)) throw Error('Invalid system: ' + id);
  const folders = (await readdir(dir, { withFileTypes: true })).filter(e => e.isDirectory()).map(e => e.name).sort();
  if (!folders.length) throw Error('No systems found');
  if (id !== undefined && !folders.includes(id)) throw Error('Unknown system: ' + id);
  const names = new Set();
  const result = [];
  for (const folder of id === undefined ? folders : [id]) {
    const config = await readJson(join(dir, folder, 'system.json'));
    if (names.has(config.name)) throw Error('Duplicate package name: ' + config.name);
    names.add(config.name);
    result.push(validateSystem(config, folder));
  }
  return result;
}

export async function scaffold(id, from, dir = 'systems') {
  if (!id || !idPattern.test(id)) throw Error('Use a lowercase system id, e.g. studio-blue');
  const [base] = await getSystems(from, dir);
  const value = { ...base, id, name: '@robinjoon-homelab/design-system-' + id, label: id, version: '0.1.0' };
  if ((await getSystems(undefined, dir)).some(s => s.name === value.name || s.id === id)) {
    throw Error('System or package already exists: ' + id);
  }
  const dest = join(dir, id);
  await mkdir(dest);
  for (const file of ['theme.css', 'tokens.json']) await cp(join(dir, base.id, file), join(dest, file));
  await writeJson(join(dest, 'system.json'), value);
  return value;
}
