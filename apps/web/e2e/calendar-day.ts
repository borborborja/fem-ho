import { expect, type Locator, type Page } from '@playwright/test';

/** Les proves d'ahir, demà i la setmana que ve també s'executen a final de mes. */
export async function revealDay(page: Page, day: string): Promise<Locator> {
  const month = page.getByTestId('calendar-month');
  const first = month.locator('.calendar-day[data-testid]').first();
  await expect(first).toBeVisible();
  const displayed = (await first.getAttribute('data-testid'))!.slice(4, 11);
  const target = day.slice(0, 7);
  if (displayed !== target) {
    await month
      .getByRole('button', { name: displayed < target ? 'Mes següent' : 'Mes anterior' })
      .click();
  }
  return month.getByTestId(`day-${day}`);
}
