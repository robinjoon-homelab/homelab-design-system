// Generate only the registrations selected by a validated system definition.
export function registration(tags) {
  return tags.map(tag => {
    const name = tag.slice(3);
    if (tag.startsWith('wa-')) {
      return "import '@awesome.me/webawesome/dist/components/" + name + '/' + name + ".js';";
    }
    const klass = 'Hl' + name[0].toUpperCase() + name.slice(1);
    return 'export class ' + klass + ' extends HTMLElement {}\n' +
      'customElements.define(' + JSON.stringify(tag) + ', ' + klass + ');';
  }).join('\n');
}
