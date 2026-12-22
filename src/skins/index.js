// Skins are auto-discovered: drop a file in this folder that default-exports a
// skin object and it shows up in the menu. Files starting with "_" are ignored.
const mods = import.meta.glob('./*.js', { eager: true });
export const skins = Object.entries(mods)
  .filter(([path]) => !path.split('/').pop().startsWith('_') && !path.endsWith('index.js'))
  .map(([, m]) => m.default)
  .filter(Boolean);
export const skinById = (id) => skins.find((s) => s.id === id) || skins[0];
