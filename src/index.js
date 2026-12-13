import '@awesome.me/webawesome/dist/components/button/button.js';
import '@awesome.me/webawesome/dist/components/input/input.js';
import '@awesome.me/webawesome/dist/components/badge/badge.js';
import '@awesome.me/webawesome/dist/components/checkbox/checkbox.js';
import '@awesome.me/webawesome/dist/components/textarea/textarea.js';
import '@awesome.me/webawesome/dist/components/switch/switch.js';
import '@awesome.me/webawesome/dist/components/callout/callout.js';
import '@awesome.me/webawesome/dist/components/card/card.js';

// Layout stays in CSS so server-rendered content can lay out before JS loads.
export class HlStack extends HTMLElement {}
export class HlGrid extends HTMLElement {}
customElements.define('hl-stack', HlStack);
customElements.define('hl-grid', HlGrid);
