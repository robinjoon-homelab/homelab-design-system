import assert from 'node:assert/strict';
import { mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';
import { buildTokens, renderTokens } from '../scripts/tokens.mjs';

const source = await readFile(new URL('../tokens/tokens.json', import.meta.url), 'utf8');
const tokens = JSON.parse(source);

test('build exports the original JSON and scopes only --hl-* variables to the root and theme', async (t) => {
  const root = await mkdtemp(join(tmpdir(), 'homelab-tokens-'));
  t.after(() => rm(root, { recursive: true, force: true }));
  await mkdir(join(root, 'tokens'));
  const file = join(root, 'tokens', 'tokens.json');
  await writeFile(file, source);
  await buildTokens(root);
  const css = await readFile(join(root, 'dist', 'tokens.css'), 'utf8');
  assert.equal(await readFile(join(root, 'dist', 'tokens.json'), 'utf8'), source);
  assert.match(css, /^:root,\s*\.hl-theme\s*\{(\s*--hl-[\w-]+: [^;]+;)+\s*\}\s*$/);
  assert.equal(new Set(css.match(/--hl-[\w-]+:/g)).size, 74);

  await writeFile(file, '{}');
  await assert.rejects(buildTokens(root), /missing version/);
  assert.equal(await readFile(join(root, 'dist', 'tokens.css'), 'utf8'), css);
  assert.equal(await readFile(join(root, 'dist', 'tokens.json'), 'utf8'), source);
});

test('all color pairs preserve both schemes, including short hex values', () => {
  const css = renderTokens(source);
  const pairs = [...css.matchAll(/--hl-([\w-]+): light-dark\((#[\da-f]+), (#[\da-f]+)\);/g)];
  assert.equal(pairs.length, 20);
  const expand = (hex) => hex.length === 4 ? hex.replace(/[\da-f]/g, '$&$&') : hex;
  for (const [, name, light, dark] of pairs) {
    assert.deepEqual([expand(light), expand(dark)], tokens.color[name].slice(0, 2), name);
  }
});

test('typography keeps precise line heights and dimensions keep their units', () => {
  const values = new Map([...renderTokens(source).matchAll(/--hl-([\w-]+): ([^;]+);/g)]
    .map(([, name, value]) => [name, value]));
  for (const [role, [size, leading, weight]] of Object.entries(tokens.type)) {
    assert.equal(values.get(`${role}-size`), `${size / 16}rem`);
    assert.equal(values.get(`${role}-weight`), String(weight));
    const height = values.get(`${role}-leading`);
    const fraction = height.match(/^calc\(([\d.]+) \/ (\d+)\)$/);
    assert.equal(fraction ? fraction[1] / fraction[2] : Number(height), leading / size);
  }
  for (const n of tokens.space) assert.equal(values.get(`space-${n}`), `${n}px`);
  assert.match(values.get('font-sans'), /"Noto Sans KR", sans-serif$/);
  assert.equal(values.get('title-break'), 'keep-all');
  assert.equal(values.get('measure-blog'), '40ic');
  assert.equal(values.get('measure-side-note-from'), '1280px');
  assert.equal(values.get('touch-min'), '44px');
  assert.equal(values.get('radius-group'), '10px');
  assert.equal(values.get('state-ms'), '140ms');
});

test('duplicate, missing and unknown roles fail validation', () => {
  const repeated = source.replace('"ink":', '"\\u0069nk": null, "ink":');
  assert.throws(() => renderTokens(repeated), /duplicate key: ink/);
  const data = structuredClone(tokens);
  delete data.color.focus;
  assert.throws(() => renderTokens(JSON.stringify(data)), /color: missing focus/);
  assert.throws(() => renderTokens(JSON.stringify({ ...tokens, extra: 0 })), /tokens: unknown extra/);
  assert.throws(() => renderTokens(JSON.stringify({ ...tokens, version: 2 })), /unsupported/);
});

test('ranges, local font names and CSS values are checked before generation', () => {
  for (const [group, role, value, error] of [
    ['space', 0, 8, /space/],
    ['space', 0, 3, /space/],
    ['type', 'editor', [16, 14, 400, 'editor'], /invalid leading/],
    ['type', 'label', [13, 20, 1001, 'label'], /invalid weight/],
    ['interaction', 'touchMin', 43, /at least 44/],
    ['interaction', 'compactMin', 48, /at least compactMin/],
    ['interaction', 'focusWidth', true, /at least 2/],
    ['interaction', 'stateMs', -1, /at least 0/],
    ['radius', 'group', -1, /radius.group/],
    ['measure', 'blog', '40px', /measure.blog/],
    ['font', 'sans', ['url(external)', 'sans-serif'], /local font names/],
    ['wrap', 'title-break', 'normal;}', /wrap.title-break/],
    ['color', 'ink', ['#123456', '#ff00ff;}', 'ink'], /#rrggbb/],
  ]) {
    const data = structuredClone(tokens);
    data[group][role] = value;
    assert.throws(() => renderTokens(JSON.stringify(data)), error);
  }
});

test('contrast checks cover text, states, highlights and controls before rounding', () => {
  for (const [role, scheme, hex, pair] of [
    ['muted', 0, '#6363b9', /light muted\/wash: 4\.4995 < 4\.5/],
    ['on-action', 1, '#76dfc7', /dark on-action\/action/],
    ['warn-bg', 0, '#d7c2ac', /light warn\/warn-bg/],
    ['mark-active', 1, '#f1f3ed', /dark ink\/mark-active/],
    ['edge', 1, '#171b1d', /dark edge\/paper: .* < 3/],
    ['focus', 0, '#ffffff', /light focus\/paper/],
  ]) {
    const data = structuredClone(tokens);
    data.color[role][scheme] = hex;
    assert.throws(() => renderTokens(JSON.stringify(data)), pair);
  }
});
