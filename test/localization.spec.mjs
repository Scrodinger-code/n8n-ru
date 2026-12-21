import { test, expect } from '@playwright/test';
import { readFileSync } from 'node:fs';

const profile = '/settings/personal';
const language = 'flowbit.n8n.uiLanguage';
let session;
test.beforeAll(() => {
  session = JSON.parse(readFileSync('.session.json', 'utf8'));
});

test.beforeEach(async ({ page, context, baseURL }) => {
  await context.addCookies(session.cookies);
  await context.setExtraHTTPHeaders({ 'browser-id': session.browserId });
  await page.route('**/*', route => {
    const req = route.request();
    if (new URL(req.url()).origin !== baseURL) return route.abort();
    return route.continue({ headers: { ...req.headers(), 'browser-id': session.browserId } });
  });
});

async function select(page, id, label) {
  await page.getByTestId(id).click();
  await page.getByText(label, { exact: true }).last().click();
}

async function changeLanguage(page, lang) {
  const label = lang === 'ru' ? 'Русский' : 'English';
  await Promise.all([
    page.waitForEvent('domcontentloaded'),
    select(page, 'language-select', label),
  ]);
  await expect(page.getByTestId('language-select')).toHaveText(label);
  await expect(page.getByTestId('language-row')).toContainText(
    lang === 'ru' ? 'Язык интерфейса' : 'Interface language');
  expect(await page.evaluate(key => localStorage.getItem(key), language)).toBe(lang);
}

test('Профиль: русский по умолчанию, RU → EN → RU и сохранение темы', async ({ page }) => {
  await page.goto(profile);
  await expect(page.getByTestId('language-select')).toHaveText('Русский');
  await select(page, 'theme-select', 'Тёмная тема');
  await expect(page.getByTestId('theme-select')).toContainText('Тёмная тема');
  await changeLanguage(page, 'en');
  await page.reload();
  await expect(page.getByTestId('language-select')).toHaveText('English');
  await expect(page.getByTestId('theme-select')).toContainText('Dark theme');
  await changeLanguage(page, 'ru');
  await expect(page.getByTestId('theme-select')).toContainText('Тёмная тема');
});

test('Прямая ссылка EN не переопределяет новый выбор в профиле', async ({ page }) => {
  await page.goto(profile + '?ui-lang=en');
  await expect(page.getByTestId('language-select')).toHaveText('English');
  await changeLanguage(page, 'ru');
  expect(new URL(page.url()).searchParams.has('ui-lang')).toBe(false);
  await page.reload();
  await expect(page.getByTestId('language-select')).toHaveText('Русский');
});

test('Незавершённая правка не теряется при смене языка', async ({ page }) => {
  await page.goto(profile);
  const field = page.getByTestId('personal-firstName-row').locator('input');
  await field.fill('');
  await select(page, 'language-select', 'English');
  await expect(page.getByText('Сначала завершите редактирование профиля.', { exact: true })).toBeVisible();
  await expect(field).toHaveValue('');
  await expect(page.getByTestId('language-select')).toHaveText('Русский');
});

const checks = [
  ['HTTP Request', 'Передавать заголовки', 'Send Headers', 'GET'],
  ['Webhook', 'Путь вебхука', 'Path', 'POST'],
  ['Code', 'переменных и методов', 'special vars/methods', 'JavaScript'],
  ['Telegram', 'ID чата', 'Chat ID'],
  ['Schedule Trigger', 'Правила запуска', 'Trigger Rules'],
];

for (const lang of ['ru', 'en']) {
  test('Редактор ' + lang.toUpperCase() + ': пять нод и технические значения', async ({ page }) => {
    const errors = [];
    page.on('pageerror', e => errors.push(e.message));
    await page.goto('/workflow/' + session.id + '?ui-lang=' + lang);
    const canvas = page.locator('.vue-flow__node');
    const panel = page.locator('.node-settings');
    await expect(canvas).toHaveCount(checks.length);
    for (const [name, ru, en, literal] of checks) {
      await test.step(name, async () => {
        const node = canvas.filter({ hasText: name });
        await expect(node).toHaveCount(1);
        await node.dblclick();
        await expect(panel).toBeVisible();
        await expect(panel).toContainText(lang === 'ru' ? ru : en);
        if (literal) {
          await expect.poll(() => panel.locator('input[readonly]').evaluateAll(
            inputs => inputs.map(input => input.value))).toContain(literal);
        }
        if (name === 'Code') await expect(panel).toContainText(session.nodes[2].parameters.jsCode);
        await page.keyboard.press('Escape');
        await expect(panel).toBeHidden();
      });
    }
    const result = await page.request.get('/rest/workflows/' + session.id);
    expect(result.ok()).toBeTruthy();
    const { data } = await result.json();
    expect(data.name).toBe('Test');
    expect(data.active).toBe(false);
    for (const original of session.nodes) {
      expect(data.nodes.find(n => n.id === original.id)).toMatchObject(original);
    }
    expect(errors).toEqual([]);
  });
}

const aiChecks = [
  ['AI Agent', 'Текст промпта', 'Prompt (User Message)'],
  ['OpenAI Chat Model', 'Использовать Responses API', 'Use Responses API'],
  ['Simple Memory', 'Размер окна контекста', 'Context Window Length'],
  ['Qdrant Vector Store', 'Коллекция Qdrant', 'Qdrant Collection'],
  ['Embeddings OpenAI', 'Модель', 'Model'],
];

for (const lang of ['ru', 'en']) {
  test('ИИ и LangChain ' + lang.toUpperCase() + ': агент, модель, память и поиск', async ({ page }) => {
    const errors = [];
    page.on('pageerror', e => errors.push(e.message));
    const { id, nodes, connections } = session.ai;
    await page.goto('/workflow/' + id + '?ui-lang=' + lang);
    const canvas = page.locator('.vue-flow__node');
    const panel = page.locator('.node-settings');
    await expect(canvas).toHaveCount(aiChecks.length);
    for (const [name, ru, en] of aiChecks) {
      await test.step(name, async () => {
        const node = canvas.filter({ hasText: name });
        await expect(node).toHaveCount(1);
        await node.dblclick();
        await expect(panel).toBeVisible();
        await expect(panel).toContainText(lang === 'ru' ? ru : en);
        if (name === 'AI Agent') {
          await expect(panel.locator('textarea').first()).toHaveValue(nodes[0].parameters.text);
        }
        await page.keyboard.press('Escape');
        await expect(panel).toBeHidden();
      });
    }
    const result = await page.request.get('/rest/workflows/' + id);
    expect(result.ok()).toBeTruthy();
    const { data } = await result.json();
    expect(data.active).toBe(false);
    expect(data.connections).toEqual(connections);
    for (const original of nodes) {
      const current = data.nodes.find(n => n.id === original.id);
      expect(current).toMatchObject(original);
      expect(current.parameters).toEqual(original.parameters);
    }
    expect(errors).toEqual([]);
  });
}
