import { readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { strict as assert } from 'node:assert';

const url = 'https://raw.githubusercontent.com/n8n-io/n8n/n8n%403.6.8/packages/frontend/@n8n/i18n/src/locales/en.json';
const source = process.argv[2] ? readFileSync(process.argv[2]) : await fetch(url).then(async response => {
  assert(response.ok, 'Cannot fetch upstream en.json');
  return Buffer.from(await response.arrayBuffer());
});
assert.equal(createHash('sha256').update(source).digest('hex'),
  '71db76951a2c5b1e89136d275ac3e67d1659a759ccc8d9387d1565caa50fc40d');
const ru = JSON.parse(readFileSync(new URL('../locales/ru.json', import.meta.url), 'utf8'));
const tokens = s => s.match(/<\/?[a-z][^<>]*>|\{[^{}]+\}|@:[\w.]+|\||\x60[^\x60]+\x60/gi) ?? [];
let total = 0;
function compare(a, b, key) {
  if (typeof a === 'string') {
    assert.equal(typeof b, 'string', key);
    assert(b.trim() || !a.trim(), key);
    assert.deepEqual(tokens(b), tokens(a), key);
    total++;
    return;
  }
  assert.deepEqual(Object.keys(b).sort(), Object.keys(a).sort(), key);
  for (const k of Object.keys(a)) compare(a[k], b[k], key ? key+'.'+k : k);
}
compare(JSON.parse(source), ru, '');
console.log('Verified strings:', total);
