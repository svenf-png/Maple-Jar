import AxeBuilder from '@axe-core/playwright';
import { expect, type Page, test } from '@playwright/test';
import {
  captureEntry,
  connectE2e,
  go,
  overviewHeading,
  settleForAxe,
  setupHousehold,
} from './helpers';

async function ready(page: Page) {
  await connectE2e(page, 'empty');
  await setupHousehold(page);
  await go(page, '#/budgets');
  await page.getByRole('button', { name: 'Limit festlegen: Lebensmittel' }).click();
  await page.getByLabel('Monatslimit in CAD').fill('100');
  await page.getByRole('button', { name: 'Speichern' }).click();
  await captureEntry(page, { amount: '40', category: 'Lebensmittel', merchant: 'Supermarkt A' });
  await captureEntry(page, { amount: '12,50', category: 'Lebensmittel', merchant: 'Supermarkt B' });
  await captureEntry(page, { amount: '9,45', category: 'Restaurant', merchant: 'Café B' });
}

const entryLink = (page: Page, name: RegExp) => page.getByRole('main').getByRole('link', { name });

test('Übersicht: Budget-Zeile führt in den Verlauf, gefiltert auf die Kategorie', async ({
  page,
}) => {
  await ready(page);
  await go(page, '#/');
  await expect(overviewHeading(page)).toBeVisible();
  const row = page
    .getByRole('region', { name: 'Budgets' })
    .getByRole('link', { name: /Lebensmittel/ });
  await expect(row).toHaveAttribute('href', /#\/verlauf\?kategorie=/);
  const box = await row.boundingBox();
  expect(box?.height ?? 0).toBeGreaterThanOrEqual(44);
  await row.click();

  await expect(page).toHaveURL(/#\/verlauf\?kategorie=[\w-]+$/);
  await expect(page.getByLabel('Kategorie', { exact: true })).toHaveValue(/[\w-]+/);
  await expect(entryLink(page, /Supermarkt A/)).toBeVisible();
  await expect(entryLink(page, /Supermarkt B/)).toBeVisible();
  await expect(entryLink(page, /Café B/)).toHaveCount(0);
  const focus = page.getByRole('region', { name: 'Summe nach Kategorie' });
  await expect(focus).toContainText('Lebensmittel');
  await expect(focus).toContainText('52,50');
  await expect(focus).toContainText('Einträge: 2');

  // Verlinkbar: nach dem Neuladen gilt der Filter weiter.
  await page.reload();
  await expect(page.getByRole('region', { name: 'Summe nach Kategorie' })).toContainText('52,50');
  await expect(entryLink(page, /Café B/)).toHaveCount(0);

  await page.getByRole('button', { name: 'Alle Kategorien' }).click();
  await expect(page).toHaveURL(/#\/verlauf$/);
  await expect(entryLink(page, /Café B/)).toBeVisible();
  await expect(page.getByLabel('Kategorie', { exact: true })).toHaveValue('');

  // Ohne Filter: Summen je Kategorie, absteigend; ein Tipp filtert.
  const summary = page.locator('summary', { hasText: 'Summe nach Kategorie' });
  await expect(summary).toContainText('61,95');
  await expect(summary).toBeFocused();
  await summary.click();
  const list = page.getByRole('list', { name: 'Summen je Kategorie' });
  const buttons = list.getByRole('button');
  await expect(buttons).toHaveCount(2);
  await expect(buttons.nth(0)).toHaveAccessibleName(/^Lebensmittel, 52,50/);
  await expect(buttons.nth(1)).toHaveAccessibleName(/^Restaurant und Café, 9,45/);
  await settleForAxe(page);
  const results = await new AxeBuilder({ page }).analyze();
  expect(results.violations.map((v) => v.id)).toEqual([]);

  await buttons.nth(1).click();
  await expect(page).toHaveURL(/#\/verlauf\?kategorie=[\w-]+$/);
  await expect(entryLink(page, /Café B/)).toBeVisible();
  await expect(entryLink(page, /Supermarkt A/)).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'Alle Kategorien' })).toBeFocused();
});

test('Budgets: Dialog verlinkt in den gefilterten Verlauf', async ({ page }) => {
  await ready(page);
  await go(page, '#/budgets');
  await page.getByRole('button', { name: 'Limit festlegen: Lebensmittel' }).click();
  await page.getByRole('link', { name: 'Im Verlauf ansehen' }).click();
  await expect(page).toHaveURL(/#\/verlauf\?kategorie=[\w-]+$/);
  await expect(page.getByRole('region', { name: 'Summe nach Kategorie' })).toContainText('52,50');
});

test('Zurück aus einem Eintrag behält Kategorie und Zeitraum, auch nach dem Bearbeiten', async ({
  page,
}) => {
  await ready(page);
  await go(page, '#/');
  await page
    .getByRole('region', { name: 'Budgets' })
    .getByRole('link', { name: /Lebensmittel/ })
    .click();
  await page.getByLabel('Zeitraum', { exact: true }).selectOption('all');
  await expect(page).toHaveURL(/kategorie=[\w-]+.*zeitraum=all|zeitraum=all.*kategorie=[\w-]+/);
  const filtered = page.url();

  await entryLink(page, /Supermarkt A/).click();
  await page.getByRole('link', { name: 'Bearbeiten' }).click();
  await page.getByLabel('Händler oder Notiz (optional)').fill('Supermarkt C');
  await page.getByRole('button', { name: 'Änderungen speichern' }).click();
  await expect(page).toHaveURL(/#\/eintrag\/[\w-]+$/);
  await page.getByRole('link', { name: 'Zurück' }).click();

  expect(page.url()).toBe(filtered);
  await expect(page.getByLabel('Zeitraum', { exact: true })).toHaveValue('all');
  await expect(page.getByLabel('Kategorie', { exact: true })).not.toHaveValue('');
  await expect(entryLink(page, /Supermarkt C/)).toBeVisible();
  await expect(entryLink(page, /Café B/)).toHaveCount(0);
});

test('Zurück aus einem Eintrag der Übersicht führt in die Übersicht', async ({ page }) => {
  await ready(page);
  await go(page, '#/');
  await expect(overviewHeading(page)).toBeVisible();
  await page
    .getByRole('main')
    .getByRole('link', { name: /Café B/ })
    .click();
  await page.getByRole('link', { name: 'Zurück' }).click();
  await expect(overviewHeading(page)).toBeVisible();
});
