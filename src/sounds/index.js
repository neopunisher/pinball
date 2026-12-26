// The engine's recorded sounds: <name>.mp3, all its takes one after the other, and takes.json, which says where each begins.
// Made by tools/sounds.mjs from the descriptions in tools/sounds.json; core/takes.js says what they are for.
import book from './takes.json';

const urls = import.meta.glob('./*.mp3', { query: '?url&no-inline', import: 'default', eager: true });
export default Object.fromEntries(Object.entries(book).map(([name, about]) => [name, { url: urls[`./${name}.mp3`], ...about }]));
