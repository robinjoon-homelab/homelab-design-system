import { readdirSync } from 'node:fs';

const systems = readdirSync('systems', { withFileTypes: true }).filter(entry => entry.isDirectory());

export default {
  stories: ['../stories/*.stories.js'],
  framework: '@storybook/web-components-vite',
  core: { disableTelemetry: true },
  staticDirs: systems.map(({ name }) => ({ from: `../systems/${name}/dist`, to: `/systems/${name}` })),
};
