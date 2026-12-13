import assert from 'node:assert/strict';
import { mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';
import { buildTokens, renderTokens } from '../scripts/tokens.mjs';

const homelab = await readFile(new URL('../systems/homelab/tokens.json', import.meta.url), 'utf8');
const minimal = await readFile(new URL('../systems/minimal/tokens.json', import.meta.url), 'utf8');
const tokens = JSON.parse(homelab);

test('parallel builds use only their own source and output folders', async (t) => {
  const root = await mkdtemp(join(tmpdir(), 'design-tokens-'));
  t.after(() => rm(root, { recursive: true, force: true }));
  const systems = [homelab, minimal].map((source, index) => ({
    source,
    input: join(root, 'inputs', String(index)),
    output: join(root, 'outputs', String(index)),
  }));
  await Promise.all(systems.map(async ({ input, output, source }) => {
    await mkdir(input, { recursive: true });
    await writeFile(join(input, 'tokens.json'), source);
    await buildTokens(input, output);
  }));

  const [, second] = systems;
  await writeFile(join(second.input, 'tokens.json'), '{}');
  await assert.rejects(buildTokens(second.input, second.output), /missing version/);
  for (const { source, output } of systems) {
    assert.equal(await readFile(join(output, 'tokens.json'), 'utf8'), source);
    const css = await readFile(join(output, 'tokens.css'), 'utf8');
    assert.equal(css, renderTokens(source));
    assert.match(css, /^:root,\s*\.hl-theme\s*\{(\s*--hl-[\w-]+: [^;]+;)+\s*\}\s*$/);
    assert.equal(new Set(css.match(/--hl-[\w-]+:/g)).size, 74);
  }
});

test('Minimal shares layout steps but uses its own palette and smaller corners', () => {
  const alternate = JSON.parse(minimal);
  assert.deepEqual(alternate.space, tokens.space);
  for (const mode of [0, 1]) {
    assert.notEqual(alternate.color.action[mode], tokens.color.action[mode]);
    assert.notEqual(alternate.color.paper[mode], tokens.color.paper[mode]);
  }
  assert.ok(alternate.radius.control < tokens.radius.control);
  assert.ok(alternate.radius.group < tokens.radius.group);
});

for (const [name, source] of Object.entries({ homelab, minimal })) {
  test(`${name} preserves 20 color pairs and checks contrast in both modes`, () => {
    const { color } = JSON.parse(source);
    const css = renderTokens(source);
    const pairs = [...css.matchAll(/--hl-([\w-]+): light-dark\((#[\da-f]+), (#[\da-f]+)\);/g)];
    assert.equal(pairs.length, 20);
    const expand = (hex) => hex.length === 4 ? hex.replace(/[\da-f]/g, '$&$&') : hex;
    for (const [, role, light, dark] of pairs) {
      assert.deepEqual([expand(light), expand(dark)], color[role].slice(0, 2), role);
    }
    for (const [i, mode] of ['light', 'dark'].entries()) {
      for (const [role, threshold] of [['ink', '4.5'], ['focus', '3']]) {
        const data = JSON.parse(source);
        data.color[role][i] = color.paper[i];
        assert.throws(() => renderTokens(JSON.stringify(data)), {
          message: `${mode} ${role}/paper: 1.0000 < ${threshold}`,
        });
      }
    }
  });
}

test('typography keeps precise line heights and dimensions keep their units', () => {
  const values = new Map([...renderTokens(homelab).matchAll(/--hl-([\w-]+): ([^;]+);/g)]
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
  const repeated = homelab.replace('"ink":', '"\\u0069nk": null, "ink":');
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
