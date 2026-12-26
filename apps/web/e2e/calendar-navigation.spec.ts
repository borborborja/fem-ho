import { expect, test, type Page } from '@playwright/test';
import { enterAsNew, token } from './entrar.js';

async function setup(page: Page, name: string) {
  await enterAsNew(page, {
    name,
    email: `agenda-${name}@example.com`,
    password: 'la-contrasenya-de-prova',
  });
  const headers = { authorization: `Bearer ${await token(page)}` };
  const scopes = (await (await page.request.get('/api/v1/scopes', { headers })).json()) as {
    id: string;
  }[];
  const post = async (path: string, data: Record<string, string>) => {
    const response = await page.request.post(`/api/v1/${path}`, { headers, data });
    await expect(response).toBeOK();
    return (await response.json()) as { id: string };
  };
  return { headers, scope_id: scopes[0]!.id, post };
}

test('la data i el mode sobreviuen al canvi d’any, al febrer i a una recàrrega', async ({
  page,
}) => {
  const { scope_id } = await setup(page, 'dates');
  await page.goto(`/calendar?scopes=${scope_id}&date=2026-12-31`);
  const next = page.getByRole('button', { name: 'Mes següent' });
  await next.click();
  await expect(page.getByTestId('day-2027-01-31')).toHaveAttribute('data-selected', 'true');
  await next.click();
  await expect(page.getByTestId('day-2027-02-28')).toHaveAttribute('data-selected', 'true');
  await page.getByTestId('calendar-mode-week').click();
  await page.getByTestId('calendar-next').click();
  await expect(page.getByTestId('week-day-2027-03-07')).toHaveAttribute('data-selected', 'true');
  await page.getByTestId('calendar-mode-day').click();
  await page.getByTestId('calendar-previous').click();
  await page.reload();
  await expect(page.getByTestId('calendar-day')).toContainText('2027');
  const query = new URL(page.url()).searchParams;
  expect(query.get('scopes')).toBe(scope_id);
  expect(query.get('date')).toBe('2027-03-06');
  expect(query.get('view')).toBe('day');
  await page.getByTestId('calendar-today').click();
  await page.getByTestId('calendar-mode-month').click();
  await expect(page.locator('.calendar-day[aria-current="date"]')).toHaveAttribute(
    'data-selected',
    'true',
  );
});

test('la graella i el rail respecten el projecte i comparteixen les edicions', async ({ page }) => {
  const { scope_id, post } = await setup(page, 'projecte');
  const { id: project_id } = await post('projects', { scope_id, name: 'Cuina' });
  const due_date = '2027-01-03';
  const { id } = await post('tasks', {
    scope_id,
    project_id,
    due_date,
    title: 'Arreglar l’aixeta',
  });
  await post('tasks', { scope_id, due_date, title: 'Canviar la roda' });
  await page.goto(`/calendar?scopes=${scope_id}&projects=${project_id}&date=${due_date}&view=day`);
  const day = page.getByTestId('calendar-day');
  const rail = page.getByTestId('inbox-rail');
  for (const area of [day, rail]) {
    await expect(area).toContainText('Arreglar l’aixeta');
    await expect(area).not.toContainText('Canviar la roda');
  }
  await page.getByTestId(`day-item-task:${id}`).click();
  await page.getByTestId('task-title').fill('Reparar el desguàs');
  await page.getByTestId('task-save').click();
  for (const area of [day, rail]) await expect(area).toContainText('Reparar el desguàs');
  await day.getByTestId('day-add').click();
  const input = rail.locator('[data-testid="quick-add-inbox"] input').first();
  await expect(input).toBeFocused();
  await input.fill('Comprar una junta');
  await input.press('Enter');
  for (const area of [day, rail]) await expect(area).toContainText('Comprar una junta');
  await rail.getByTestId('full-edit-inbox').first().click();
  await expect(page.getByTestId('task-due-date')).toHaveValue(due_date);
  await expect(page.getByTestId('task-project')).toHaveValue(project_id);
});

test('la diària ordena cites i tasques juntes i permet baixar un adjunt de la cita', async ({
  page,
}) => {
  const { scope_id, post, headers } = await setup(page, 'fitxers');
  const { id: calendar_id } = await post('calendars', {
    scope_id,
    name: 'Visites',
    kind: 'events',
    origin: 'local',
  });
  const { id } = await post('events', {
    calendar_id,
    summary: 'Visita al taller',
    description: 'Portar el comprovant de la reserva',
    starts_at: '2027-01-04T12:00:00Z',
    ends_at: '2027-01-04T13:00:00Z',
  });
  const filename = 'comprovant'.repeat(7) + '.txt';
  const upload = await page.request.post(`/api/v1/events/${id}/attachments?filename=${filename}`, {
    headers: { ...headers, 'content-type': 'application/octet-stream' },
    data: Buffer.from('Detall de la visita'),
  });
  await expect(upload).toBeOK();
  await post('tasks', {
    scope_id,
    due_date: '2027-01-04',
    due_time: '08:15',
    title: 'Agafar les claus',
  });
  await page.setViewportSize({ width: 320, height: 680 });
  await page.goto('/calendar?date=2027-01-04&view=day');
  const items = page.getByTestId('calendar-day').locator('[data-testid^="day-item-"]');
  await expect(items).toContainText(['Agafar les claus', 'Visita al taller']);
  await items.last().click();
  const sheet = page.getByTestId('event-sheet');
  await expect(sheet).toContainText('Portar el comprovant de la reserva');
  await expect(sheet).toContainText(filename);
  await expect(sheet.getByTestId('attachment-input')).toHaveCount(0);
  expect(await sheet.evaluate((el) => el.scrollWidth - el.clientWidth)).toBeLessThanOrEqual(1);
  const download = page.waitForEvent('download');
  await sheet.getByText(filename, { exact: false }).first().click();
  expect((await download).suggestedFilename()).toBe(filename);
  await page.keyboard.press('Escape');
  await expect(sheet).toHaveCount(0);
});

test('el tauler general ofereix l’únic àmbit, refresca la tasca i obre un dia', async ({
  page,
}) => {
  const { scope_id } = await setup(page, 'resum');
  await page.goto('/dashboard');
  const dashboard = page.getByTestId('dashboard-screen');
  const input = dashboard.getByRole('combobox');
  await input.fill('Preparar el dinar');
  await input.press('Enter');
  await page.getByTestId(`quick-add-scope-${scope_id}`).click();
  await expect(input).toHaveValue('');
  const month = page.getByTestId('dashboard-calendar');
  const today = month.locator('[aria-current="date"]');
  const date = (await today.getAttribute('data-testid'))!.slice(4);
  await page.getByTestId('full-edit-dashboard').click();
  await page.getByTestId('task-title').fill('Visitar el mercat');
  await page.getByTestId('task-due-date').fill(date);
  await page.getByTestId('task-save').click();
  await expect(page.getByTestId('dashboard-today')).toContainText('Visitar el mercat');
  await month.getByRole('button', { name: 'Mes següent' }).click();
  await expect(today).toHaveCount(0);
  const first = month.locator('.calendar-day[data-testid]').first();
  const chosen = (await first.getAttribute('data-testid'))!.slice(4);
  await first.click();
  await expect(page.getByTestId('calendar-day')).toBeVisible();
  expect(new URL(page.url()).searchParams.get('date')).toBe(chosen);
});

test('fer una tasca des del calendari conserva el projecte i impedeix duplicar la cita', async ({
  page,
}) => {
  const { scope_id, post } = await setup(page, 'convertir');
  const { id: project_id } = await post('projects', { scope_id, name: 'Salut' });
  const { id: calendar_id } = await post('calendars', {
    scope_id,
    name: 'Visites',
    origin: 'local',
    kind: 'events',
  });
  await post('events', {
    calendar_id,
    summary: 'Revisió de la vista',
    starts_at: '2027-01-08T10:00:00Z',
    ends_at: '2027-01-08T10:45:00Z',
  });
  await page.setViewportSize({ width: 320, height: 680 });
  await page.goto(`/calendar?projects=${project_id}&scopes=${scope_id}&date=2027-01-08&view=day`);
  const rail = page.getByTestId('inbox-rail');
  const convert = rail.getByRole('button', { name: 'Fer-ne una tasca' });
  await expect(convert).toBeVisible();
  await page.route('**/api/v1/tasks', (route) => route.abort(), { times: 1 });
  await convert.click();
  await expect(page.getByTestId('toast')).toBeVisible();
  const response = page.waitForResponse(
    (response) =>
      response.url().endsWith('/api/v1/tasks') && response.request().method() === 'POST',
  );
  await convert.click();
  const task = (await (await response).json()) as { id: string };
  expect(task).toMatchObject({ title: 'Revisió de la vista', project_id, due_date: '2027-01-08' });
  await expect(page.getByTestId(`day-item-task:${task.id}`)).toBeVisible();
  await expect(convert).toHaveCount(0);
  const eye = rail.locator('[data-testid^="inbox-event-eye-"]');
  await eye.click();
  await expect(page.getByText('Aquest element ja té una tasca vinculada.')).toBeVisible();
  await expect(eye).toHaveAttribute('aria-pressed', 'false');
});

test('la bústia deixa plegar i desplegar un àmbit al calendari', async ({ page }) => {
  const { scope_id, post, headers } = await setup(page, 'plegar');
  const { id: other } = await post('scopes', {
    name: 'Casa',
    kind: 'individual',
    color: '--plou-pink',
  });
  await expect(
    await page.request.patch('/api/v1/auth/settings', { headers, data: { scope_mode: 'multi' } }),
  ).toBeOK();
  await post('tasks', { scope_id: other, title: 'Regar els testos', due_date: '2027-01-05' });
  await post('tasks', { scope_id, title: 'Comprar sabó', due_date: '2027-01-05' });
  await page.goto(`/calendar?scopes=${scope_id},${other}&date=2027-01-05`);
  const rail = page.getByTestId('inbox-rail');
  const group = rail.getByRole('button', { name: /casa/i });
  await expect(group).toHaveAttribute('aria-expanded', 'true');
  await group.click();
  await expect(group).toHaveAttribute('aria-expanded', 'false');
  await expect(rail).not.toContainText('Regar els testos');
  await expect(rail).toContainText('Comprar sabó');
  await page.reload();
  await expect(group).toHaveAttribute('aria-expanded', 'false');
  await group.click();
  await expect(rail).toContainText('Regar els testos');
});

test('convertir una cita en un àmbit amb tipologia requereix una tria abans de desar', async ({
  page,
}) => {
  const { scope_id, post, headers } = await setup(page, 'tipus');
  const { id: task_type_id } = await post('task-types', { scope_id, name: 'Visita' });
  const { id: calendar_id } = await post('calendars', {
    scope_id,
    name: 'Feina',
    origin: 'local',
    kind: 'events',
  });
  await post('events', {
    calendar_id,
    summary: 'Inspecció del local',
    starts_at: '2027-01-11T12:00:00Z',
    ends_at: '2027-01-11T12:30:00Z',
  });
  await expect(
    await page.request.patch(`/api/v1/scopes/${scope_id}/settings`, {
      headers,
      data: { task_types_enabled: true, task_type_required: true },
    }),
  ).toBeOK();
  await page.goto(`/calendar?scopes=${scope_id}&date=2027-01-11&view=day`);
  const convert = page.getByTestId('inbox-rail').getByRole('button', { name: 'Fer-ne una tasca' });
  const picker = page.getByTestId('inbox-type-picker');
  await convert.click();
  await expect(picker).toContainText('Inspecció del local');
  await page.keyboard.press('Escape');
  await expect(picker).toHaveCount(0);
  await convert.click();
  const choice = picker.getByRole('button', { name: 'Visita', exact: true });
  await page.route('**/api/v1/tasks', (route) => route.abort(), { times: 1 });
  await choice.click();
  await expect(picker.getByRole('alert')).toBeVisible();
  const saved = page.waitForResponse(
    (r) => r.url().endsWith('/api/v1/tasks') && r.request().method() === 'POST',
  );
  await choice.click();
  expect(await (await saved).json()).toMatchObject({
    scope_id,
    task_type_id,
    title: 'Inspecció del local',
  });
  await expect(picker).toHaveCount(0);
  await expect(convert).toHaveCount(0);
});
