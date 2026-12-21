import { readFileSync } from 'node:fs';
import { strict as assert } from 'node:assert';
import { createHash } from 'node:crypto';
import { translateNodes } from './nodes.mjs';

const file = process.argv[2] ?? '/usr/local/lib/node_modules/n8n/node_modules/n8n-nodes-base/dist/types/nodes.json';
const raw = readFileSync(file);
assert.equal(createHash('sha256').update(raw).digest('hex'),
  '425078f0c3f2b54399ba7333f60b24638f6219250ec20338893307fd86c0db8e',
  'Review the n8n-nodes-base schema for this version');
const dictionary = name => JSON.parse(readFileSync(new URL('../locales/' + name + '.ru.json', import.meta.url)));
const strings = dictionary('nodes');
const overrides = dictionary('overrides');
const tokens = v => v.match(/<code>.*?<\/code>|<\/?[a-z][^<>]*>|\{[^{}]+\}|`[^`]+`|\$[\w.]+/gi) ?? [];
function validateDictionary(map) {
  for (const [en, ru] of Object.entries(map)) {
    assert.equal(typeof ru, 'string', en);
    assert(ru.trim().length && (en === ru || !ru.startsWith('=')), en);
    assert.deepEqual(tokens(ru), tokens(en), en);
  }
}
for (const map of [strings, ...Object.values(overrides)]) validateDictionary(map);

function verify(raw, prefix, expected, strings, overrides, aiStrings) {
  const records = JSON.parse(raw).map(n => ({...n, name:prefix + n.name}));
  const snapshot = JSON.stringify(records);
  const converted = translateNodes(records, strings, overrides, aiStrings);
  assert.equal(JSON.stringify(records) === snapshot, true, 'Input modified');
  const seen = new Set(), changed = new Set(), texts = new Set();
  let count = 0;
  function check(a,b,path,node) {
    if (a === b) return;
    if (typeof a === 'string') {
      assert(/^(description|hints\.\d+\.message|properties\.\d+(?:\.(?:options|values|modes)\.\d+)*\.(?:displayName|description|hint|placeholder|typeOptions\.slowLoadNotice\.message|action|name))$/.test(path),path);
      assert.equal(b,overrides[node]?.[a] ?? strings[a],path);
      changed.add(node); texts.add(a); count++;
      return;
    }
    assert(a && typeof a === 'object',path);
    assert.deepEqual(Object.keys(a),Object.keys(b),path);
    for (const k of Object.keys(a)) {
      if (k === 'name' && !(path.match(/options\.\d+$/) && 'value' in a && (!('displayName' in a) || a.displayName === a.name)))
        assert.equal(a.name,b.name,path);
      check(a[k],b[k],path ? path+'.'+k : k,node);
    }
  }
  for (const [i,node] of records.entries()) {
    const name = node.name.slice(prefix.length);
    if (node.hidden) { assert.equal(node,converted[i]); continue; }
    seen.add(name);
    check(node,converted[i],'',name);
  }
  assert.equal(seen.size,expected);
  assert.deepEqual([...seen].filter(n => !changed.has(n)),[]);
  console.log({nodes:seen.size,versions:records.filter(n=>!n.hidden).length,translatedTexts:texts.size,changedFields:count});
}
verify(raw, 'n8n-nodes-base.', 426, strings, overrides);
const ai = dictionary('langchain');
const schema = readFileSync(process.argv[3] ?? '/usr/local/lib/node_modules/n8n/node_modules/@n8n/n8n-nodes-langchain/dist/types/nodes.json');
assert.equal(createHash('sha256').update(schema).digest('hex'),
  '68f1ce96538fcbeae32cc68088d7a1c96cfd0d6a75af96692f62498f85b40a4a',
  'Review the LangChain schema for this version');
validateDictionary(ai);
for (const [en, ru] of Object.entries(ai)) {
  const technical = text => text.match(/https?:[^\s"'<>]+|\b[A-Za-z]+_\w+\b/g) ?? [];
  assert.deepEqual(technical(ru), technical(en), en);
}
// Collect every text eligible under the same field rules, including unchanged model names.
const keys = new Set();
const probe = new Proxy({}, { getOwnPropertyDescriptor(_, key) { keys.add(key); } });
const types = JSON.parse(schema).map(node => ({ ...node, name: '@n8n/n8n-nodes-langchain.' + node.name }));
translateNodes(types, strings, overrides, probe);
assert.deepEqual(new Set(Object.keys(ai)), keys, 'LangChain dictionary coverage');
verify(schema, '@n8n/n8n-nodes-langchain.', 103, ai, {}, ai);
assert.equal(ai['Prompt (User Message)'],'Текст промпта');
assert.equal(ai['Top P'],'Top P');
assert.equal(ai['Qwen3 Max'],'Qwen3 Max');
for (const name of ['community.demo','@other/n8n-nodes-langchain.agent']) {
  const other = {name,description:'Get',properties:[{displayName:'Send Body'}]};
  assert.equal(translateNodes([other],strings,overrides,ai)[0],other);
}
for (const literal of ['GET','POST','DELETE','PATCH','PUT','JSON','OAuth2','URL']) assert.equal(strings[literal]??literal,literal);
assert.equal(strings['Send Body'],'Передавать тело запроса');
assert.equal(strings['Ignore SSL Issues (Insecure)'],'Игнорировать ошибки сертификата SSL (небезопасно)');
const example = {name:'n8n-nodes-base.httpRequest',displayName:'HTTP Request',description:'Method',
  properties:[
    {displayName:'Send Body',name:'sendBody',default:false},
    {displayName:'Method',name:'method',default:'GET',options:[{name:'GET',value:'GET'}]},
    {displayName:'Body',name:'body',placeholder:'application/xml',default:'={{ $json.email }}'},
    {displayName:'Options',name:'options',options:[{displayName:'User',name:'user',type:'string',default:'Test'}]},
  ]};
const [localized] = translateNodes([example], strings, overrides);
assert.equal(localized.displayName,'HTTP Request');
assert.equal(localized.properties[0].displayName,'Передавать тело запроса');
assert.deepEqual(localized.properties[1].options, example.properties[1].options);
assert.equal(localized.properties[2].placeholder,'application/xml');
assert.equal(localized.properties[2].default,example.properties[2].default);
assert.equal(localized.properties[3].options[0].name,'user');
assert.equal(localized.properties[3].options[0].default,'Test');
