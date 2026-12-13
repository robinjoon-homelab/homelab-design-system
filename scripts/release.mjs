import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { readJson } from './systems.mjs';

const { SYSTEM_ID: id, GITHUB_SHA: sha } = process.env;
const { systems } = await readJson('artifacts/registry.json');
const entry = systems.find(system => system.id === id);
if (!entry || !/^[a-f0-9]{40}$/.test(sha)) throw Error('Expected a registered system and a commit');
const file = join('artifacts', entry.path);
const hash = createHash('sha256').update(await readFile(file)).digest('hex');
if (hash !== entry.sha256) throw Error('Package changed after verification');
const tag = id + '/v' + entry.version;
execFileSync('gh', ['release', 'create', tag, '--target', sha, '--latest=false',
  '--title', entry.label + ' ' + entry.version,
  '--notes', entry.name + '@' + entry.version + '\n\nSHA-256 ' + hash,
  file, file + '.sha256', 'systems/' + id + '/dist/release.json'], { stdio: 'inherit' });
