import { build } from 'esbuild';
import postcss from 'postcss';
import { createHash } from 'node:crypto';
import { mkdir, readFile, readdir, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { buildCatalog } from './catalog.mjs';
import { buildTokens } from './tokens.mjs';
import { components } from '../src/catalog.js';

const read = file => readFile(file, 'utf8');
const pkg = JSON.parse(await read('package.json'));
const output = (file, contents) => writeFile(join('dist', file), contents);
await mkdir('dist', { recursive: true });
await Promise.all([buildTokens(), buildCatalog()]);

// Extract only the theme variables. The upstream global resets would style the host editor.
const styles = 'node_modules/@awesome.me/webawesome/dist/styles';
const vendor = await build({
  entryPoints: [join(styles, 'themes/default.css')],
  bundle: true, write: false, logLevel: 'silent',
});
const defaults = new Map();
postcss.parse(vendor.outputFiles[0].text).walkRules(rule => {
  if (!rule.selector.includes(':root')) return;
  rule.walkDecls(/^--wa-/, ({ prop, value }) => defaults.set(prop, value));
});
if (!defaults.has('--wa-form-control-height')) throw Error('Missing Web Awesome theme');
const variables = [...defaults].map(([key, value]) => '  ' + key + ': ' + value + ';');
for (const [variant, role] of Object.entries({ success: 'ok', warning: 'warn', danger: 'danger' })) {
  for (const level of ['quiet', 'normal', 'loud']) {
    const loud = level === 'loud';
    const prefix = '  --wa-color-' + variant;
    variables.push(
      prefix + '-fill-' + level + ': var(--hl-' + role + (loud ? '' : '-bg') + ');',
      prefix + '-on-' + level + ': var(--hl-' + (loud ? 'paper' : role) + ');',
      prefix + '-border-' + level + ': var(--hl-' + role + ');',
    );
  }
}
const gapRules = components['hl-stack'].props.gap.options.map(({ value }) =>
  'hl-stack[gap="' + value + '"] { gap: var(--hl-space-' + value + '); }\n' +
  'hl-grid[gap="' + value + '"] { --hl-grid-gap: var(--hl-space-' + value + '); }'
);
const css = [
  (await read('dist/tokens.css')).replace(/^:root,\s*/, ''),
  '.hl-theme {', ...variables, '}',
  await read('src/theme.css'), await read('src/layouts.css'), ...gapRules, '',
].join('\n');
await output('homelab.css', css);

const { metafile } = await build({
  entryPoints: ['src/index.js', 'src/flow.js'],
  target: 'es2022', platform: 'browser', format: 'esm', bundle: true, metafile: true,
  outdir: 'dist', minify: true, legalComments: 'inline',
});

// Keep attribution with the offline copy, including transitive code in the JS bundle.
const roots = new Set();
for (const file of Object.keys(metafile.inputs)) {
  const root = file.match(/^(.*node_modules\/(?:@[^/]+\/)?[^/]+)\//)?.[1];
  if (root) roots.add(root);
}
const notices = ['Third-party software included in the browser bundle.'];
for (const root of [...roots].sort()) {
  const meta = JSON.parse(await read(join(root, 'package.json')));
  const license = (await readdir(root)).find(name => /^licen[cs]e(\.(txt|md))?$/i.test(name));
  notices.push('## ' + meta.name + ' ' + meta.version,
    license ? (await read(join(root, license))).trim() : meta.license);
}
await output('THIRD_PARTY_NOTICES.md', notices.join('\n\n') + '\n');

const assets = ['index.js', 'homelab.css', 'flow.js', 'tokens.json', 'tokens.css',
  'catalog.json', 'custom-elements.json', 'THIRD_PARTY_NOTICES.md'];
const sha256 = {};
for (const file of assets) {
  sha256[file] = createHash('sha256').update(await readFile(join('dist', file))).digest('hex');
}
await output('release.json', JSON.stringify({ name: pkg.name, version: pkg.version, sha256 }, null, 2) + '\n');
console.log(pkg.name + '@' + pkg.version + ' · ' + Object.keys(components).length + ' components');
