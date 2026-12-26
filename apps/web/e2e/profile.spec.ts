import { expect, test } from '@playwright/test';
import { enterAsNew } from './entrar.js';

test.use({ viewport: { width: 320, height: 640 }, serviceWorkers: 'block' });

test('el nom es pot recuperar si falla el desament i el canvi de contrasenya manté la sessió', async ({
  page,
}) => {
  const account = {
    name: 'Perfil',
    email: `perfil-${crypto.randomUUID()}@example.test`,
    password: 'la-contrasenya-de-prova',
  };
  await enterAsNew(page, account);
  const adminRequests: string[] = [];
  page.on('request', (request) => {
    const path = new URL(request.url()).pathname;
    if (path.startsWith('/api/v1/admin/')) adminRequests.push(path);
  });
  await page.goto('/settings');
  await page.getByTestId('settings-tab-profile').click();

  const name = page.getByTestId('profile-name');
  await name.fill('  Nora Ferrer  ');
  await page.route('**/api/v1/auth/me', (route) =>
    route.request().method() === 'PATCH'
      ? route.fulfill({ status: 503, json: { detail: 'Unavailable' } })
      : route.continue(),
  );
  await name.blur();
  await expect(page.getByRole('alert')).toContainText('El servidor no contesta');
  await expect(name).toHaveValue(/Nora Ferrer/u);
  await page.unroute('**/api/v1/auth/me');
  await page.getByTestId('profile-name-retry').click();
  await expect(page.getByText('Nom desat', { exact: true })).toBeVisible();
  await page.reload();
  await expect(name).toHaveValue('Nora Ferrer');

  const toggle = page.getByTestId('settings-gravatar');
  await expect(toggle).toBeChecked();
  await page.route('**/api/v1/auth/settings', (route) =>
    route.request().method() === 'PATCH'
      ? route.fulfill({ status: 503, json: { detail: 'Unavailable' } })
      : route.continue(),
  );
  await toggle.click();
  await expect(page.getByRole('alert')).toContainText('El servidor no contesta');
  await expect(toggle).toBeChecked();
  await page.unroute('**/api/v1/auth/settings');
  await toggle.click();
  await expect(toggle).not.toBeChecked();

  const current = page.getByTestId('password-current');
  const next = page.getByTestId('password-new');
  const save = page.getByTestId('password-submit');
  await expect(current).toHaveAttribute('autocomplete', 'current-password');
  await expect(next).toHaveAttribute('autocomplete', 'new-password');
  await current.fill('incorrecta');
  await next.fill('curta');
  await expect(save).toBeDisabled();
  await expect(page.getByText(/mínim 10 caràcters/u)).toBeVisible();
  const updated = 'segona-contrasenya-de-prova';
  await next.fill(updated);
  await save.click();
  await expect(page.getByRole('alert')).toHaveText('La contrasenya actual no és correcta.');
  await current.fill(account.password);
  await expect(page.getByRole('alert')).toHaveCount(0);
  await next.press('Enter');
  await expect(page.getByText(/Contrasenya canviada/u)).toBeVisible();
  await expect(current).toHaveValue('');
  await expect(next).toHaveValue('');
  await expect(save).toBeDisabled();
  await current.fill(updated);
  await expect(page.getByText(/Contrasenya canviada/u)).toHaveCount(0);
  await page.reload();
  await expect(name).toHaveValue('Nora Ferrer');
  await expect(toggle).not.toBeChecked();
  expect(adminRequests).toEqual([]);
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(320);
});
