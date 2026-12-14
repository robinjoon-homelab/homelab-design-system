import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { components } from '../src/catalog.js';
import { elements } from '../src/elements.js';
import { primitives, sizing } from '../src/primitives.js';

const layouts = { 'hl-stack': 'HlStack', 'hl-grid': 'HlGrid', 'hl-cluster': 'HlCluster' };

function layoutDeclaration(tagName, spec) {
  const attributes = Object.entries(spec.props).map(([name, rule]) => ({
    name, description: rule.label,
    type: { text: rule.type === 'enum' ? rule.options.map(item => `'${item.value}'`).join(' | ') : rule.type },
  }));
  return {
    kind: 'class', name: layouts[tagName], tagName, customElement: true,
    description: spec.label, slots: [{ name: '', description: '배치할 요소' }], attributes,
  };
}

// The bundled package does not ship the vendor's internal base-class modules.
function publicItems(items) {
  return items
    .filter(item => !item.privacy || item.privacy === 'public')
    .map(({ inheritedFrom, ...item }) => item);
}

function webAwesomeDeclaration(tagName, spec, upstream) {
  const source = upstream.find(item => item.customElement && item.tagName === tagName);
  if (!source) throw new Error(`Missing Web Awesome element: ${tagName}`);
  const { name, description, summary, cssParts, cssProperties, slots, events } = source;
  const attributes = publicItems(source.attributes);
  const members = publicItems(source.members);
  if (spec.content !== 'none' && !slots?.some(slot => slot.name === '')) {
    throw new Error(`Missing default slot: ${tagName}`);
  }
  for (const [key, rule] of Object.entries(spec.props)) {
    const attribute = attributes.find(item => item.name === key);
    const types = attribute?.type?.text.split('|').map(item => item.trim()) ?? [];
    const valid = rule.type === 'enum'
      ? rule.options.every(item => types.includes(`'${item.value}'`))
      : types.includes(rule.type);
    if (!valid || !members.some(item => item.name === attribute.fieldName)) {
      throw new Error(`Web Awesome attribute mismatch: ${tagName}.${key}`);
    }
  }
  return {
    kind: 'class', name, tagName, customElement: true, description, summary,
    attributes, members, cssParts, cssProperties, slots, events,
  };
}

export function createManifest(upstream, selected = components) {
  const source = upstream.modules.flatMap(module => module.declarations ?? []);
  const declarations = Object.entries(selected).map(([tagName, spec]) =>
    Object.hasOwn(layouts, tagName)
      ? layoutDeclaration(tagName, spec)
      : webAwesomeDeclaration(tagName, spec, source),
  );
  const path = 'dist/index.js';
  const exports = declarations.map(({ tagName, name }) => ({
    kind: 'custom-element-definition', name: tagName, declaration: { name, module: path },
  }));
  return { schemaVersion: '1.0.0', modules: [{ kind: 'javascript-module', path, declarations, exports }] };
}

export async function buildCatalog(system, distDir) {
  const pkg = JSON.parse(await readFile('package.json', 'utf8'));
  const upstream = JSON.parse(await readFile('node_modules/@awesome.me/webawesome/dist/custom-elements.json', 'utf8'));
  const webAwesomeVersion = pkg.devDependencies['@awesome.me/webawesome'];
  if (upstream.package.version !== webAwesomeVersion) throw new Error('Web Awesome version mismatch');
  const manifest = createManifest(upstream);
  const catalog = {
    schemaVersion: 1, systemId: system.id, label: system.label, name: system.name,
    version: system.version, webAwesomeVersion, themeContract: 1, components, elements, primitives, sizing,
  };
  await mkdir(distDir, { recursive: true });
  await writeFile(join(distDir, 'custom-elements.json'), JSON.stringify(manifest, null, 2) + '\n');
  await writeFile(join(distDir, 'catalog.json'), JSON.stringify(catalog, null, 2) + '\n');
}
