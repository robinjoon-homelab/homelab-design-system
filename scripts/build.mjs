import { build } from 'esbuild';
import postcss from 'postcss';
import { createHash } from 'node:crypto';
import { mkdir, readFile, readdir, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { buildCatalog } from './catalog.mjs';
import { buildTokens } from './tokens.mjs';
import { getSystems, writeJson } from './systems.mjs';
import { components } from '../src/catalog.js';
import { registration } from '../src/index.js';

const read = file => readFile(file, 'utf8');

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

async function stylesheet(system, selected, dir, dist) {
  const layouts = [];
  for (const key of ['stack', 'grid', 'cluster']) {
    const tag = 'hl-' + key;
    if (!selected[tag]) continue;
    layouts.push(await read('src/' + key + '.css'));
    const gap = key === 'grid' ? '--hl-grid-gap' : 'gap';
    for (const { value } of selected[tag].props.gap.options) {
      layouts.push(tag + '[gap="' + value + '"] { ' + gap + ': var(--hl-space-' + value + '); }');
    }
  }
  const css = [
    (await read(join(dist, 'tokens.css'))).replace(/^:root,\s*/, ''),
    '.hl-theme {', ...variables, '}', await read('src/theme.css'), ...layouts,
    await read(join(dir, 'theme.css')), '',
  ].join('\n');
  if (/@import|url\s*\(|:root\b/i.test(css)) throw Error('Unexpected global or external style: ' + system.id);
  await writeFile(join(dist, system.id + '.css'), css);
}

async function bundle(selected, dist) {
  const options = { target: 'es2022', platform: 'browser', format: 'esm', bundle: true, minify: true, legalComments: 'inline' };
  const { metafile } = await build({
    ...options, metafile: true, outfile: join(dist, 'index.js'),
    stdin: { contents: registration(Object.keys(selected)), resolveDir: process.cwd() },
  });
  // The document renderer must reject even valid components from a different system.
  await build({
    ...options, entryPoints: ['src/flow.js'], outfile: join(dist, 'flow.js'),
    plugins: [{
      name: 'selected-catalog',
      setup(builder) {
        builder.onLoad({ filter: /[\\/]src[\\/]catalog\.js$/ }, () => ({
          contents: 'export const components = ' + JSON.stringify(selected),
        }));
      },
    }],
  });
  return metafile;
}

async function noticesFor(metafile) {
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
  return notices.join('\n\n') + '\n';
}

for (const system of await getSystems(process.argv[2])) {
  const { id, name, label, version } = system;
  const dir = join('systems', id);
  const dist = join(dir, 'dist');
  const selected = Object.fromEntries(system.components.map(key => [key, components[key]]));
  await mkdir(dist, { recursive: true });
  await Promise.all([buildTokens(dir, dist), buildCatalog(system, dist, selected)]);
  await stylesheet(system, selected, dir, dist);
  const meta = await bundle(selected, dist);
  await writeFile(join(dist, 'THIRD_PARTY_NOTICES.md'), await noticesFor(meta));
  const sha256 = {};
  for (const file of ['index.js', id + '.css', 'flow.js', 'tokens.json', 'tokens.css',
    'catalog.json', 'custom-elements.json', 'THIRD_PARTY_NOTICES.md']) {
    sha256[file] = createHash('sha256').update(await readFile(join(dist, file))).digest('hex');
  }
  await writeJson(join(dist, 'release.json'), { systemId: id, name, label, version, sha256 });
  console.log(name + '@' + version + ' · ' + system.components.length + ' components');
}
