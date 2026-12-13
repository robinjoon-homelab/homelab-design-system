const files = import.meta.glob('../systems/*/dist/catalog.json', { eager: true, import: 'default' });
export const catalogs = Object.fromEntries(Object.values(files).map(catalog => [catalog.systemId, catalog]));
