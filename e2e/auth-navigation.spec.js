const { test, expect } = require('@playwright/test');

test('unauthenticated visitors are redirected away from protected pages', async ({ page }) => {
  await page.goto('/assets');
  await expect(page).toHaveURL(/\/login$/);
  await expect(page.getByRole('heading', { name: 'Welcome back' })).toBeVisible();
});

test('a new MEMBER can register, sign in, navigate, and sign out', async ({ page }) => {
  const email = `browser-${Date.now()}@example.test`;

  await page.goto('/register');
  await page.getByPlaceholder('John Doe').fill('Browser Test User');
  await page.getByPlaceholder('analyst@company.com').fill(email);
  await page.getByPlaceholder('Min. 10 characters').fill('Browser-Test-Password-2026!');
  await page.getByRole('button', { name: 'Create Account' }).click();
  await expect(page.getByText('Account created! Redirecting to login...')).toBeVisible();
  await expect(page).toHaveURL(/\/login$/, { timeout: 10_000 });

  await page.getByPlaceholder('analyst@company.com').fill(email);
  await page.getByPlaceholder('••••••••').fill('Browser-Test-Password-2026!');
  await page.getByRole('button', { name: 'Sign In' }).click();
  await expect(page).toHaveURL(/\/dashboard$/, { timeout: 10_000 });
  await expect(page.getByRole('heading', { name: 'Dashboard' })).toBeVisible();
  await expect(page.getByText('MEMBER', { exact: true })).toBeVisible();

  await page.getByRole('link', { name: 'Assets' }).click();
  await expect(page).toHaveURL(/\/assets$/);
  await expect(page.getByRole('heading', { name: 'Asset Inventory' })).toBeVisible();

  await page.getByRole('button', { name: 'Sign Out' }).click();
  await expect(page).toHaveURL(/\/login$/);
  await expect(page.getByRole('heading', { name: 'Welcome back' })).toBeVisible();
});
