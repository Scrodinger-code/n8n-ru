import { strict as assert } from 'node:assert';
import { createHash } from 'node:crypto';
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

// Only for the pinned 3.6.8 editor. Reuse its settings row and theme dropdown.
export function patchProfile(ui, app) {
  const name = 'SettingsPersonalView-DGmGdGmC.js';
  const file = readFileSync(join(ui, 'assets', name), 'utf8');
  assert.equal(createHash('sha256').update(file).digest('hex'),
    '6f387ab85c98069146d8427d1b77bc1985fdcc655248cd14bbd4ee0d81e47922',
    'Profile component changed. Check the language selector before building.');
  const theme = 'D(C(I),{title:C(i).baseText(`settings.personal.theme`)';
  const scope = 'function Ne(e){let t=Me.value.find';
  for (const anchor of [theme, scope]) assert.equal(file.split(anchor).length, 2);
  assert.equal(app.split(name).length, 3);

  // Re is the profile's pending save. X and Z hold form and saved values.
  const helpers = `
    const fbCurrent = fbEnglish ? 'en' : 'ru';
    const fbLabel = fbEnglish ? 'Interface language' : 'Язык интерфейса';
    const fbNote = fbEnglish
      ? 'Applies to this browser. The page will reload.'
      : 'Выбор сохранится в этом браузере. Страница перезагрузится.';
    const fbItems = [{value:'ru',label:'Русский'}, {value:'en',label:'English'}];
    async function fbChoose(next) {
      if (next === fbCurrent || !fbItems.some(item => item.value === next)) return;
      await Re;
      if (Ve.value !== null || Object.keys(Z.value).some(key => X[key] !== Z.value[key])) {
        s({type:'warning', title:fbEnglish
          ? 'Finish editing your profile before switching languages.'
          : 'Сначала завершите редактирование профиля.'});
        return;
      }
      try {
        localStorage.setItem('flowbit.n8n.uiLanguage', next);
      } catch {
        s({type:'error',title:fbEnglish
          ? 'Allow site storage to save your language.'
          : 'Разрешите хранение данных сайта, чтобы сохранить язык.'});
        return;
      }
      const url = new URL(location.href);
      url.searchParams.delete('ui-lang');
      history.replaceState(history.state, '', url.href);
      location.reload();
    }
  `;
  const row = `D(C(I),{title:fbLabel,description:fbNote,'data-test-id':'language-row'},{
    action:k(()=>[D(C(_e),{'model-value':fbCurrent,items:fbItems,size:'medium',
      'aria-label':fbLabel,'data-test-id':'language-select','onUpdate:modelValue':fbChoose},
      {default:k(()=>[g('span',null,fbEnglish?'English':'Русский')]),_:1})]),_:1}),`;
  const updated = 'import {fbEnglish} from "./app-CqAvvHyk.js";\n' +
    file.replace(scope, () => helpers + scope).replace(theme, () => row + theme);
  const digest = createHash('sha256').update(updated).digest('hex').slice(0,12);
  const localized = 'SettingsPersonalView-ru-' + digest + '.js';
  writeFileSync(join(ui, 'assets', localized), updated, { mode: 0o644 });
  return app.replaceAll(name, localized) + '\nexport {__fbEnglish as fbEnglish};\n';
}
