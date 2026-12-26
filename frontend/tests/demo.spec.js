import { test, expect } from '@playwright/test';
import { readFileSync } from 'node:fs';

test.beforeEach(async ({ page, request }) => {
  test.skip(
    process.env.RESET_TEST_DEMO !== '1',
    'Тесты сбрасывают данные. Нужен отдельный демосервер.',
  );
  const result = await request.post('/api/demo/reset', {
    headers: { 'X-Actor': '0' },
    data: { confirm: true },
  });
  expect(result.ok()).toBeTruthy();
  page.on('pageerror', (err) => {
    throw err;
  });
  page.on('response', (r) => {
    if (r.status() >= 400) console.log(r.status(), r.url());
  });
  await page.goto('/');
  await expect(page.locator('h1')).toContainText('Мария');
});
function ui(page) {
  const modal = page.locator('dialog'),
    button = (name, root = page) => root.getByRole('button', { name, exact: true });
  const click = (name, root) => button(name, root).click(),
    submit = () => modal.locator('button[type=submit]').click();
  const field = (k) => modal.locator('[name="' + k + '"]');
  const role = async (name) => {
    await page.locator('.who').click();
    await modal.locator('.switchrow').filter({ hasText: name }).click();
    await expect(page.locator('.who')).toContainText(name);
    await expect(page.locator('h1')).toBeVisible();
  };
  const nav = async (name) => {
    if (!(await page.locator('aside').isVisible())) await click('Разделы');
    await page.locator('nav a').filter({ hasText: name }).click();
  };
  return { modal, click, field, role, nav, submit };
}
test('Межвузовское приглашение, состав и замена', async ({ page }) => {
  const { modal, click, field, role, submit } = ui(page);
  await click('Смотреть кандидатов');
  await expect(page.locator('.personRow')).toHaveCount(4);
  await page.locator('.rowbtn').filter({ hasText: 'Анна Ким' }).click();
  await expect(modal).toContainText('Совпадение по навыкам');
  await click('Пригласить в VisionLab');
  await expect(modal).toContainText('25 000 ₽');
  await submit();
  await expect(modal).toHaveCount(0);
  await role('Участник');
  await click('Уведомления');
  await page.locator('.switchrow').filter({ hasText: 'VisionLab' }).click();
  await expect(page.locator('.item')).toContainText('25 000 ₽');
  await click('Принять');
  await expect(page.locator('.item')).toContainText('В команде');
  await role('Основатель');
  await page.reload();
  await click('Паспорт проекта');
  await click('Команда');
  const row = page.locator('.teamMember').filter({ hasText: 'Анна Ким' });
  await expect(row).toContainText('ML-разработчик');
  await click('Участник выбыл', row);
  await click('Да, обновить');
  await click('Найти замену');
  await expect(field('role')).toHaveValue('ML-разработчик');
  await expect(field('participation')).toHaveValue('');
  await field('participation').selectOption('equity');
  await field('termsNote').fill('3 %');
  await submit();
  await expect(page.locator('main')).toContainText('Доля без оплаты · 3 %');
});
test('Отклик участника на мобильном экране', async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 812 });
  const { modal, click, role, nav, submit } = ui(page);
  await role('Участник');
  await nav('Люди и команды');
  const card = page.locator('.vacancy').filter({ hasText: 'VisionLab' });
  await expect(card).toContainText('25 000 ₽');
  await click('О проекте', card);
  await expect(modal).toContainText('25 000 ₽');
  await click('Откликнуться');
  await submit();
  await expect(modal).toHaveCount(0);
  await role('Основатель');
  await nav('Люди и команды');
  await click('Отклики и приглашения');
  await click('Принять');
  await expect(page.locator('.item')).toContainText('В команде');
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(375);
});
test('Исследование с Олегом и запись вывода', async ({ page }) => {
  const { modal, click, field, role, nav, submit } = ui(page);
  await nav('Тестирования');
  await click('Создать запрос');
  await expect(field('audience')).toHaveValue(/Инженеры/);
  await field('title').fill('Проверка брака');
  await submit();
  await click('Пригласить', modal.locator('.personRow').filter({ hasText: 'Олег Игнатов' }));
  await expect(modal).toContainText('Приглашён');
  await click('Закрыть', modal);
  await page.locator('.who').click();
  await field('actor').selectOption('11');
  await submit();
  await expect(page.locator('h1')).toContainText('Олег');
  await nav('Тестирования');
  await page.locator('.switchrow').filter({ hasText: 'Проверка брака' }).click();
  await click('Согласиться');
  await expect(modal).toHaveCount(0);
  await role('Основатель');
  await nav('Тестирования');
  await page.locator('.switchrow').filter({ hasText: 'Проверка брака' }).click();
  await click('Проведено');
  await expect(modal.locator('.personRow .chip')).toContainText('Проведено');
  await field('result').fill('Нужны примеры');
  await submit();
  await expect(modal).toHaveCount(0);
  await nav('Мои проекты');
  await click('Тесты');
  await expect(page.getByRole('definition').filter({ hasText: 'Нужны примеры' })).toBeVisible();
});
test('Пилот, переписка, результат, аналитика', async ({ page }) => {
  const { modal, click, field, role, nav, submit } = ui(page);
  await click('Запросить поддержку ОСП');
  await modal.locator('.switchrow').filter({ hasText: 'пилота' }).click();
  await field('criterion').fill('95%');
  await field('question').fill('Проверка на заводе');
  await submit();
  await expect(page.locator('.helpDetail')).toContainText('95%');
  await role('Сотрудник ОСП');
  await page.locator('.requestRow').first().click();
  await click('Взять в работу');
  await click('Ответить команде');
  await field('body').fill('Площадка готова');
  await submit();
  await expect(page.locator('.helpDetail')).toContainText('Площадка готова');
  await role('Основатель');
  await page.locator('.notice').click();
  await click('Пилот начался');
  await submit();
  await expect(page.locator('.pagetitle')).toContainText('Есть результат');
  await role('Сотрудник ОСП');
  await nav('Аналитика');
  await page.getByLabel('Поток', { exact: true }).selectOption('Весна 2026');
  const bar = page.locator('.bar').filter({ hasText: 'Пилот начался' });
  await expect(bar.locator('b')).toHaveText('1');
  await bar.click();
  await expect(modal).toContainText('VisionLab');
});
test('Событие, приглашение и календарь', async ({ page }) => {
  const { modal, click, field, role, nav, submit } = ui(page);
  await role('Сотрудник ОСП');
  await click('Создать событие');
  await field('title').fill('Встреча инженеров');
  await field('desc').fill('Разбор MVP');
  await submit();
  await expect(modal.locator('.audience')).toContainText('VisionLab');
  await submit();
  await expect(modal).toHaveCount(0);
  await role('Основатель');
  await page.locator('.notice').click();
  await click('Зарегистрироваться');
  await submit();
  await expect(modal).toHaveCount(0);
  await nav('Календарь');
  await page.getByLabel('Все события').selectOption('1');
  await expect(page.locator('main')).toContainText('Встреча инженеров');
});
test('Предпросмотр CSV и привязка импорта к Марии', async ({ page }) => {
  const { modal, click, field, role, submit } = ui(page);
  await role('Сотрудник ОСП');
  await click('Импорт паспортов');
  await field('upload').setInputFiles({
    name: 'Пример.csv',
    mimeType: 'text/csv',
    buffer: readFileSync('public/Образец.csv'),
  });
  await submit();
  await expect(field('name')).toHaveValue('Поток света');
  await expect(field('tech')).toHaveValue('Python, OpenCV');
  await field('assign').selectOption('0');
  await submit();
  await expect(page.locator('h1')).toHaveText('Поток света');
  await role('Основатель');
  await page.locator('.projectPick').click();
  await modal.locator('.switchrow').filter({ hasText: 'Поток света' }).click();
  await expect(page.locator('.hero')).toContainText('Поток света');
});
for (const ext of ['xlsx', 'json']) {
  test('Импорт ' + ext, async ({ page }) => {
    const { click, field, submit } = ui(page);
    await page.locator('.projectPick').click();
    await click('Импортировать');
    await field('upload').setInputFiles(
      ext === 'xlsx'
        ? 'tests/passport.xlsx'
        : {
            name: 'project.json',
            mimeType: 'application/json',
            buffer: Buffer.from(
              JSON.stringify({ name: 'Оптика', uni: 'ИТМО', description: 'Материалы для линз' }),
            ),
          },
    );
    await submit();
    await expect(field('name')).toHaveValue('Оптика');
    await submit();
    await expect(page.locator('h1')).toHaveText('Оптика');
    await page.reload();
    await expect(page.locator('main')).toContainText('Материалы для линз');
  });
}
test('Профиль, закладки, настройки, рекомендации и дайджест', async ({ page }) => {
  const { modal, nav, click, field, submit } = ui(page);
  await click('Сохранить', page.locator('.eventCard').first());
  await nav('Сохранённое');
  await expect(page.locator('.eventCard')).toHaveCount(1);
  await page.locator('.profileIcon').click();
  await field('hours').fill('13');
  await submit();
  await expect(modal).toHaveCount(0);
  await nav('Уведомления');
  await click('Настроить');
  await field('digest').selectOption('Раз в день');
  await submit();
  await expect(modal).toHaveCount(0);
  await click('Дайджест');
  await expect(page.locator('.digest')).toContainText('Раз в день');
  await nav('Главная');
  await click('Скрыть рекомендацию', page.locator('.focusCard').first());
  await expect(page.locator('.candidateRow')).toHaveCount(0);
  await click('Настроить');
  await click('Вернуть скрытые рекомендации');
  await expect(page.locator('.candidateRow')).toBeVisible();
});
test('Все разделы на телефоне', async ({ page }) => {
  const { role } = ui(page);
  await page.setViewportSize({ width: 360, height: 800 });
  for (const name of ['Основатель', 'Участник', 'Сотрудник ОСП']) {
    if (name !== 'Основатель') await role(name);
    const targets = await page.locator('nav a').evaluateAll((nodes) => nodes.map((el) => el.href));
    for (const url of targets) {
      await page.goto(url);
      await expect(page.locator('nav a.active')).toHaveAttribute('href', new URL(url).hash);
      await expect(page.locator('main h1')).toBeVisible();
      expect(
        await page.evaluate(() => document.documentElement.scrollWidth),
        name + ' ' + url,
      ).toBeLessThanOrEqual(360);
    }
  }
});
