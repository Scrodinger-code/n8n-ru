// Неофициальная модификация UI для n8n 3.6.8. См. LICENSE.md и NOTICE.md.
import { patchProfile } from './profile.mjs';
import { readFileSync, writeFileSync, existsSync, renameSync } from 'node:fs';
import { translateNodes } from './nodes.mjs';
import { join } from 'node:path';
import { createHash } from 'node:crypto';
import { strict as assert } from 'node:assert';

const ui = process.argv[2] ?? '/usr/local/lib/node_modules/n8n/node_modules/n8n-editor-ui/dist';
const file = join(ui, 'assets', 'app-CqAvvHyk.js');
const src = readFileSync(file, 'utf8');
const ru = readFileSync(new URL('../locales/ru.json', import.meta.url), 'utf8');
assert.equal(Object.keys(JSON.parse(ru)).length, 13182, 'Unexpected dictionary size');
const start = src.indexOf('{"agents.hitl.destinationHint":');
const last = src.indexOf('"settings.context.skills.catalog.categories.design":', start);
const end = src.indexOf('};function', last) + 1;
assert(start >= 0 && last > start && end > last, 'Unsupported editor bundle');
const en = src.slice(start, end);
assert.equal(createHash('sha256').update(en).digest('hex'),
  'c071a8608e647d9d248cacda266becacd0bb0306de2ecec67fd82180b368acb2',
  'English dictionary changed. Review the new release before patching.');
assert(!src.includes('/* n8n-ru:3.6.8 */'), 'Already patched');
assert(!existsSync(file + '.br') && !existsSync(file + '.gz'), 'Unexpected precompressed assets');

// English stays available. A browser preference only affects this origin.
// Keep n8n's internal locale and API requests unchanged.
function englishPreferred() {
  try {
    const key = 'flowbit.n8n.uiLanguage';
    const selected = new URLSearchParams(location.search).get('ui-lang');
    if (selected === 'en' || selected === 'ru') {
      localStorage.setItem(key, selected);
    }
    return localStorage.getItem(key) === 'en';
  } catch {
    return false;
  }
}
const dict = JSON.stringify(JSON.stringify(JSON.parse(ru))).replaceAll('<', '\\u003c');
const hook = 're=(t=[])=>{let n=Rdt(t);';
assert.equal(src.split(hook).length, 2, 'Node registry hook changed');
const loadDictionary = name => {
  const values = JSON.parse(readFileSync(new URL('../locales/' + name + '.ru.json', import.meta.url)));
  return 'JSON.parse(' + JSON.stringify(JSON.stringify(values)).replaceAll('<', '\\u003c') + ')';
};
const expr = '/* n8n-ru:3.6.8 */(__fbEnglish?' +
  en + ':JSON.parse(' + dict + '))';
const setup = 'const __fbEnglish=(' + englishPreferred.toString() + ')();' +
  'const __fbTranslate=__fbEnglish?items=>items:((strings,overrides,aiStrings)=>items=>(' +
  translateNodes.toString() + ')(items,strings,overrides,aiStrings))(' +
  loadDictionary('nodes') + ',' + loadDictionary('overrides') + ',' + loadDictionary('langchain') + ');';
const tail = src.slice(end).replace(hook, () => hook.replace('Rdt(t)', 'Rdt(__fbTranslate(t))'));
assert.notEqual(tail, src.slice(end));
assert(src.slice(0,start).endsWith('var die='));
const patched = patchProfile(ui, src.slice(0, start - 8) + setup + 'var die=' + expr + tail);
writeFileSync(file + '.ru.tmp', patched, {flag:'wx', mode:0o644});
renameSync(file + '.ru.tmp', file);
console.log('n8n 3.6.8 · Russian UI ready');
