const { test, expect } = require('@playwright/test');
require('dotenv').config();
const prisma = require('../db');
const bcrypt = require('bcryptjs');
const { randomUUID } = require('node:crypto');

const password = 'Browser-Test-Password-2026!';
const apiBase = 'http://127.0.0.1:5173';

async function signIn(page, email) {
  // Each Playwright test gets a fresh browser context and starts at `/`.
  // Navigate explicitly so the login form is mounted before locating its fields.
  await page.goto('/login');
  await expect(page.getByRole('heading', { name: 'Welcome back' })).toBeVisible();
  await page.getByPlaceholder('analyst@company.com').fill(email);
  await page.getByPlaceholder('••••••••').fill(password);
  const loginResponsePromise = page.waitForResponse(response =>
    response.url().includes('/api/auth/login') && response.request().method() === 'POST'
  );
  await page.getByRole('button', { name: 'Sign In' }).click();
  await expect(page).toHaveURL(/\/dashboard$/, { timeout: 10_000 });
  return (await loginResponsePromise).json();
}

async function registerAndLogin(page, name, email) {
  // Seed routine test identities directly so the E2E suite does not exhaust
  // the real public-registration rate limit across three browser engines.
  const password_hash = await bcrypt.hash(password, 12);
  await prisma.$transaction(async tx => {
    const user = await tx.user.create({
      data: { name, email, password_hash, role: 'MEMBER' }
    });
    const organization = await tx.organization.create({
      data: { name: `${name}'s Workspace`, slug: `e2e-${randomUUID()}` }
    });
    await tx.organizationMembership.create({
      data: { user_id: user.id, organization_id: organization.id, role: 'OWNER' }
    });
  });
  return signIn(page, email);
}

test('unauthenticated visitors are redirected away from protected pages', async ({ page }) => {
  await page.goto('/assets');
  await expect(page).toHaveURL(/\/login$/);
  await expect(page.getByRole('heading', { name: 'Welcome back' })).toBeVisible();
});

test('a workspace MEMBER can navigate and is denied scanner imports', async ({ page }) => {
  const email = `browser-member-${Date.now()}@example.test`;
  await registerAndLogin(page, 'Browser Member', email);
  const member = await prisma.user.findUnique({ where: { email } });
  const membership = await prisma.organizationMembership.findFirst({ where: { user_id: member.id } });
  await prisma.organizationMembership.update({ where: { id: membership.id }, data: { role: 'MEMBER' } });
  await page.getByRole('button', { name: 'Sign Out' }).click();
  const session = await signIn(page, email);

  await expect(page.getByRole('heading', { name: 'Dashboard' })).toBeVisible();
  await expect(page.getByText('MEMBER', { exact: true })).toBeVisible();

  await page.getByRole('link', { name: 'Assets' }).click();
  await expect(page).toHaveURL(/\/assets$/);
  await expect(page.getByRole('heading', { name: 'Asset Inventory' })).toBeVisible();

  const authHeaders = { Authorization: `Bearer ${session.token}` };
  const historyBeforeResponse = await page.request.get(`${apiBase}/api/scans`, { headers: authHeaders });
  expect(historyBeforeResponse.ok()).toBeTruthy();
  const historyBefore = await historyBeforeResponse.json();

  const denied = await page.request.post(`${apiBase}/api/scans/import`, {
    headers: authHeaders,
    multipart: {
      scannerName: 'Nessus',
      fileType: 'csv',
      file: {
        name: 'member-denied.csv',
        mimeType: 'text/csv',
        buffer: Buffer.from('IP,Hostname,Title,CVE,Severity,CVSS\n203.0.113.91,member-denied,Denied import,CVE-2026-9001,High,8.1\n')
      }
    }
  });
  expect(denied.status()).toBe(403);

  const historyAfterResponse = await page.request.get(`${apiBase}/api/scans`, { headers: authHeaders });
  expect(historyAfterResponse.ok()).toBeTruthy();
  const historyAfter = await historyAfterResponse.json();
  expect(historyAfter.map(scan => scan.id)).toEqual(historyBefore.map(scan => scan.id));

  await page.getByRole('button', { name: 'Sign Out' }).click();
  await expect(page).toHaveURL(/\/login$/);
});

test('an ANALYST can import a CSV, manage remediation, inspect audit history, and export reports', async ({ page }) => {
  const suffix = `${Date.now()}-${Math.floor(Math.random() * 100000)}`;
  const email = `browser-analyst-${suffix}@example.test`;
  const hostname = `e2e-host-${suffix}`;
  const findingTitle = `Browser E2E finding ${suffix}`;
  const ip = `203.0.113.${1 + Math.floor(Math.random() * 254)}`;

  const analystSession = await registerAndLogin(page, 'Browser Analyst', email);
  const authHeaders = { Authorization: `Bearer ${analystSession.token}` };
  const scansBeforeResponse = await page.request.get(`${apiBase}/api/scans`, { headers: authHeaders });
  expect(scansBeforeResponse.ok()).toBeTruthy();
  const scansBefore = await scansBeforeResponse.json();
  const analystUser = await prisma.user.findUnique({ where: { email } });
  const analystMembership = await prisma.organizationMembership.findFirst({ where: { user_id: analystUser.id } });
  await prisma.organizationMembership.update({ where: { id: analystMembership.id }, data: { role: 'ANALYST' } });

  // Refresh the session so the newly assigned role is reflected in the signed token.
  await page.getByRole('button', { name: 'Sign Out' }).click();
  await signIn(page, email);
  await expect(page.getByRole('link', { name: 'Import Scan' })).toBeVisible();

  await page.getByRole('link', { name: 'Import Scan' }).click();
  await expect(page.getByRole('heading', { name: 'Import Scan' })).toBeVisible();
  await page.getByRole('combobox').nth(1).selectOption('csv');
  await page.locator('input[type="file"]').setInputFiles({
    name: 'analyst-import.csv',
    mimeType: 'text/csv',
    buffer: Buffer.from(`IP,Hostname,Title,CVE,Severity,CVSS\n${ip},${hostname},${findingTitle},CVE-2026-9002,High,8.1\n`)
  });
  const imported = page.waitForResponse(response =>
    response.url().includes('/api/scans/import') && response.request().method() === 'POST'
  );
  await page.getByRole('button', { name: 'Upload & Process Scan' }).click();
  expect((await imported).status()).toBe(201);
  await expect(page.getByText('Scan imported successfully.')).toBeVisible();

  await page.getByRole('link', { name: 'Scan History' }).click();
  await expect(page.getByRole('heading', { name: 'Scan History' })).toBeVisible();
  await expect(page.getByRole('cell', { name: 'Nessus' }).first()).toBeVisible();
  const scansAfterResponse = await page.request.get(`${apiBase}/api/scans`, { headers: authHeaders });
  expect(scansAfterResponse.ok()).toBeTruthy();
  expect((await scansAfterResponse.json()).length).toBe(scansBefore.length + 1);

  await page.getByRole('link', { name: 'Assets' }).click();
  await expect(page.getByText(hostname)).toBeVisible();
  await expect(page.getByText(ip)).toBeVisible();

  await page.getByRole('link', { name: 'Remediation Center' }).click();
  await expect(page.getByRole('heading', { name: 'Remediation Command Center' })).toBeVisible();
  const finding = page.locator('article.card').filter({ hasText: hostname });
  await expect(finding).toBeVisible();
  const statusUpdate = page.waitForResponse(response =>
    response.url().includes('/api/vulnerabilities/') && response.request().method() === 'PUT'
  );
  await finding.getByRole('combobox').selectOption('In Progress');
  expect((await statusUpdate).status()).toBe(200);

  const deadline = new Date(Date.now() + 7 * 86400000).toISOString().slice(0, 10);
  const dueDateUpdate = page.waitForResponse(response =>
    response.url().includes('/api/vulnerabilities/') && response.request().method() === 'PUT'
  );
  await finding.locator('input[type="date"]').fill(deadline);
  expect((await dueDateUpdate).status()).toBe(200);

  await page.getByRole('link', { name: 'Audit Timeline' }).click();
  await expect(page.getByRole('heading', { name: 'Evidence & Audit Timeline' })).toBeVisible();
  await expect(page.getByText(findingTitle, { exact: true })).toBeVisible();
  const auditEvent = page.locator('article.card').filter({ hasText: findingTitle });
  await expect(auditEvent.getByText('In Progress', { exact: true })).toBeVisible();

  await page.getByRole('link', { name: 'Reports' }).click();
  await expect(page.getByRole('heading', { name: 'Reporting & Analytics' })).toBeVisible();
  const pdfDownload = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Download PDF Report' }).click();
  expect((await pdfDownload).suggestedFilename()).toMatch(/\.pdf$/i);

  const csvDownload = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Download CSV Report' }).click();
  expect((await csvDownload).suggestedFilename()).toMatch(/\.csv$/i);
});


test('workspace owner can invite a teammate who accepts through the invitation page', async ({ page }) => {
  const suffix = `${Date.now()}-${Math.floor(Math.random() * 100000)}`;
  const ownerEmail = `workspace-owner-${suffix}@example.test`;
  const inviteeEmail = `workspace-invitee-${suffix}@example.test`;
  await registerAndLogin(page, 'Workspace Owner', ownerEmail);

  await page.getByRole('link', { name: 'Workspace & Team' }).click();
  await expect(page.getByRole('heading', { name: 'Workspace & Team' })).toBeVisible();
  await expect(page.getByText('Workspace members (1)')).toBeVisible();
  await page.getByLabel('Email address').fill(inviteeEmail);
  await page.getByLabel('Workspace role').selectOption('MEMBER');
  const invitationResponsePromise = page.waitForResponse(response =>
    response.url().includes('/api/workspaces/invitations') && response.request().method() === 'POST'
  );
  await page.getByRole('button', { name: 'Create invite' }).click();

  const invitationResponse = await invitationResponsePromise;
  const invitationText = await invitationResponse.text();
  let invitationBody;
  try {
    invitationBody = JSON.parse(invitationText);
  } catch {
    invitationBody = { message: invitationText };
  }
  expect(invitationResponse.status(), JSON.stringify(invitationBody)).toBe(201);

  const inviteLink = page.getByLabel('Invitation link');
  await expect(inviteLink).toBeVisible();
  const inviteUrl = await inviteLink.inputValue();
  expect(inviteUrl).toContain('/accept-invitation?token=');

  const inviteePage = await page.context().newPage();
  // Open the invite before authentication so the protected-route destination
  // is carried through registration and login.
  await inviteePage.goto(inviteUrl);
  await expect(inviteePage).toHaveURL(/\/login$/, { timeout: 10_000 });
  await inviteePage.getByRole('link', { name: 'Create one' }).click();
  await expect(inviteePage).toHaveURL(/\/register$/);
  await inviteePage.getByPlaceholder('John Doe').fill('Workspace Invitee');
  await inviteePage.getByPlaceholder('analyst@company.com').fill(inviteeEmail);
  await inviteePage.getByPlaceholder('Min. 10 characters').fill(password);
  const registrationResponse = inviteePage.waitForResponse(response =>
    response.url().includes('/api/auth/register') && response.request().method() === 'POST'
  );
  await inviteePage.getByRole('button', { name: 'Create Account' }).click();
  expect((await registrationResponse).status()).toBe(201);
  await expect(inviteePage).toHaveURL(/\/login$/, { timeout: 10_000 });
  const loginResponse = inviteePage.waitForResponse(response =>
    response.url().includes('/api/auth/login') && response.request().method() === 'POST'
  );
  await inviteePage.getByPlaceholder('analyst@company.com').fill(inviteeEmail);
  await inviteePage.getByPlaceholder('••••••••').fill(password);
  await inviteePage.getByRole('button', { name: 'Sign In' }).click();
  expect((await loginResponse).status()).toBe(200);
  await expect(inviteePage).toHaveURL(/\/accept-invitation\?token=/, { timeout: 10_000 });
  await expect(inviteePage.getByRole('heading', { name: 'Join a workspace' })).toBeVisible();
  await inviteePage.getByRole('button', { name: 'Accept invitation' }).click();
  await expect(inviteePage).toHaveURL(/\/dashboard$/, { timeout: 10_000 });
  await expect(inviteePage.locator('#workspace-switcher')).toBeVisible();
  await expect(inviteePage.getByText('MEMBER', { exact: true })).toBeVisible();
});

test('authenticated core pages remain usable at a narrow mobile viewport', async ({ page }) => {
  const email = `browser-mobile-${Date.now()}@example.test`;
  await registerAndLogin(page, 'Mobile Browser User', email);
  await page.setViewportSize({ width: 390, height: 844 });

  for (const [path, heading] of [
    ['/dashboard', 'Dashboard'],
    ['/assets', 'Asset Inventory'],
    ['/remediation', 'Remediation Command Center'],
    ['/audit', 'Evidence & Audit Timeline'],
    ['/reports', 'Reporting & Analytics'],
    ['/workspace', 'Workspace & Team']
  ]) {
    await page.evaluate(nextPath => {
      window.history.pushState({}, '', nextPath);
      window.dispatchEvent(new PopStateEvent('popstate'));
    }, path);
    await expect(page.getByRole('heading', { name: heading })).toBeVisible();
  }
});
