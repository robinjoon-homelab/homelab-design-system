import { components } from '../src/catalog.js';
import { elements } from '../src/elements.js';
import { primitives } from '../src/primitives.js';
import { getSystems, scaffold } from './systems.mjs';

const [action = 'list', id, from = 'homelab', ...extra] = process.argv.slice(2);
if (action === 'list' && !id) {
  const counts = [components, elements, primitives].map(group => Object.keys(group).length);
  for (const s of await getSystems()) console.log([s.id, s.label, s.name + '@' + s.version, ...counts].join('\t'));
} else if (action === 'create' && id && !extra.length) {
  const created = await scaffold(id, from);
  console.log('Created systems/' + created.id + ' from ' + from);
} else {
  throw Error('Usage: npm run system -- list | create <id> [source-id]');
}
