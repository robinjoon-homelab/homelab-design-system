import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { join } from 'node:path';

const states = ['ok', 'warn', 'danger', 'agent'];
const surfaces = ['paper', 'surface', 'wash'];
const spacing = [4, 8, 12, 16, 20, 24, 32, 40, 48, 64];
const minimum = { focusWidth: 2, focusOffset: 1, compactMin: 32, touchMin: 44, stateMs: 0 };
const fallbacks = { sans: 'sans-serif', mono: 'monospace', serif: 'serif' };
const wrapping = {
  'title-break': ['keep-all', 'normal'],
  'prose-break': ['normal', 'keep-all'],
  'prose-line-break': ['strict', 'normal'],
  'overflow-wrap': ['anywhere', 'normal'],
};

function check(valid, message) {
  if (!valid) throw new Error(message);
}

function parseTokens(source) {
  const data = JSON.parse(source);
  // JSON.parse silently keeps the last duplicate. Check keys in each object before rendering.
  const stack = [];
  for (const [token, quoted, colon] of source.matchAll(/("(?:[^"\\]|\\.)*")\s*(:?)|[{}]/g)) {
    if (token === '{') stack.push(new Set());
    if (token === '}') stack.pop();
    if (colon) {
      const key = JSON.parse(quoted);
      check(!stack.at(-1).has(key), `duplicate key: ${key}`);
      stack.at(-1).add(key);
    }
  }
  return data;
}

function fields(group, object, required) {
  check(object && typeof object === 'object' && !Array.isArray(object), `${group}: expected object`);
  for (const name of required) check(Object.hasOwn(object, name), `${group}: missing ${name}`);
  for (const name of Object.keys(object)) check(required.includes(name), `${group}: unknown ${name}`);
}

function luminance(hex) {
  const [r, g, b] = [1, 3, 5].map((start) => {
    const c = parseInt(hex.slice(start, start + 2), 16) / 255;
    return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

function contrast(colors, foregrounds, backgrounds, threshold) {
  for (const fg of foregrounds) {
    for (const bg of backgrounds) {
      for (const [i, mode] of ['light', 'dark'].entries()) {
        const a = luminance(colors[fg][i]);
        const b = luminance(colors[bg][i]);
        const ratio = (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
        check(ratio >= threshold, `${mode} ${fg}/${bg}: ${ratio.toFixed(4)} < ${threshold}`);
      }
    }
  }
}

function shortHex(hex) {
  return hex.replace(/^#(.)\1(.)\2(.)\3$/, '#$1$2$3');
}

function colors(color, values) {
  const backgrounds = states.map((name) => `${name}-bg`);
  const text = ['ink', 'muted', 'action'];
  fields('color', color, [
    ...surfaces, ...text, ...states, ...backgrounds,
    'line', 'edge', 'focus', 'on-action', 'mark', 'mark-active',
  ]);
  for (const [name, pair] of Object.entries(color)) {
    check(Array.isArray(pair) && pair.length === 3, `color.${name}: expected light, dark and usage`);
    const [light, dark, usage] = pair;
    check(typeof usage === 'string' && usage.trim(), `color.${name}: missing usage`);
    check([light, dark].every((hex) => typeof hex === 'string' && /^#[0-9a-f]{6}$/.test(hex)),
      `color.${name}: expected lowercase #rrggbb`);
    values[name] = `light-dark(${shortHex(light)}, ${shortHex(dark)})`;
  }
  contrast(color, [...text, ...states], surfaces, 4.5);
  contrast(color, ['on-action'], ['action'], 4.5);
  contrast(color, ['ink'], ['mark', 'mark-active'], 4.5);
  for (const state of states) contrast(color, ['ink', state, 'muted', 'action'], [`${state}-bg`], 4.5);
  contrast(color, ['edge', 'focus'], [...surfaces, ...backgrounds], 3);
}

function typography({ type, font, wrap }, values) {
  fields('type', type, ['feature', 'heading', 'section', 'reading', 'editor', 'ui', 'label', 'mono']);
  for (const [name, style] of Object.entries(type)) {
    check(Array.isArray(style) && style.length === 4, `type.${name}: expected size, leading, weight and usage`);
    const [size, leading, weight, usage] = style;
    check(Number.isSafeInteger(size) && size > 0, `type.${name}: invalid size`);
    check(Number.isFinite(leading) && leading >= size, `type.${name}: invalid leading`);
    check(Number.isInteger(weight) && weight >= 1 && weight <= 1000, `type.${name}: invalid weight`);
    check(typeof usage === 'string' && usage.trim(), `type.${name}: missing usage`);
    values[`${name}-size`] = `${size / 16}rem`;
    const ratio = leading / size;
    values[`${name}-leading`] = Number(ratio.toFixed(4)) === ratio ? ratio : `calc(${leading} / ${size})`;
    values[`${name}-weight`] = weight;
  }

  fields('font', font, Object.keys(fallbacks));
  for (const [name, stack] of Object.entries(font)) {
    check(Array.isArray(stack) && stack.at(-1) === fallbacks[name], `font.${name}: expected ${fallbacks[name]}`);
    check(stack.every((f) => typeof f === 'string' && /^[-a-zA-Z][a-zA-Z0-9 -]*$/.test(f)),
      `font.${name}: expected local font names`);
    values[`font-${name}`] = stack.map((f) => /[ A-Z]/.test(f) ? `"${f}"` : f).join(', ');
  }
  fields('wrap', wrap, Object.keys(wrapping));
  for (const [name, value] of Object.entries(wrap)) {
    check(wrapping[name].includes(value), `wrap.${name}: invalid value`);
    values[name] = value;
  }
}

function kebab(name) {
  return name.replace(/[A-Z]/g, (letter) => '-' + letter.toLowerCase());
}

function dimensions({ space, radius, interaction, measure }, values) {
  check(Array.isArray(space) && spacing.every((n) => space.includes(n)) &&
    space.every((n, i) => Number.isSafeInteger(n) && n % 4 === 0 && n > (space[i - 1] ?? 0)),
    'space: expected complete ascending 4px scale without duplicates');
  for (const n of space) values[`space-${n}`] = `${n}px`;

  fields('radius', radius, ['control', 'group']);
  for (const [name, n] of Object.entries(radius)) {
    check(Number.isSafeInteger(n) && n >= 0, `radius.${name}: invalid radius`);
    values[`radius-${name}`] = `${n}px`;
  }
  fields('interaction', interaction, Object.keys(minimum));
  for (const [name, n] of Object.entries(interaction)) {
    check(Number.isSafeInteger(n) && n >= minimum[name], `interaction.${name}: expected at least ${minimum[name]}`);
    values[kebab(name)] = `${n}${name === 'stateMs' ? 'ms' : 'px'}`;
  }
  check(interaction.touchMin >= interaction.compactMin, 'touchMin must be at least compactMin');

  fields('measure', measure, ['blogFallback', 'blog', 'document', 'wideTableFrom', 'navigationFrom', 'sideNoteFrom']);
  for (const [name, value] of Object.entries(measure)) {
    const pattern = name === 'blog' ? /^[1-9]\d*ic$/ : /^[1-9]\d*px$/;
    check(typeof value === 'string' && pattern.test(value), `measure.${name}: invalid length`);
    values[`measure-${kebab(name)}`] = value;
  }
}

export function renderTokens(source) {
  const data = parseTokens(source);
  fields('tokens', data, ['version', 'color', 'type', 'font', 'wrap', 'space', 'radius', 'interaction', 'measure']);
  check(data.version === 1, 'unsupported design token version');
  const values = {};
  colors(data.color, values);
  typography(data, values);
  dimensions(data, values);
  const lines = Object.entries(values).map(([name, value]) => `  --hl-${name}: ${value};`);
  return `:root,\n.hl-theme {\n${lines.join('\n')}\n}\n`;
}

export async function buildTokens(root = join(import.meta.dirname, '..')) {
  const source = await readFile(join(root, 'tokens', 'tokens.json'), 'utf8');
  const css = renderTokens(source);
  const dist = join(root, 'dist');
  await mkdir(dist, { recursive: true });
  await writeFile(join(dist, 'tokens.css'), css);
  await writeFile(join(dist, 'tokens.json'), source);
}
