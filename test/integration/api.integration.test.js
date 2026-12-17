const test = require('node:test');
const assert = require('node:assert/strict');

const enabled = process.env.RUN_DB_INTEGRATION === 'true';

test('API integration: authentication, authorization boundary, and remediation audit', { skip: !enabled }, async () => {
  process.env.JWT_SECRET ||= 'integration-only-secret-value-with-at-least-32-characters';
  process.env.CLIENT_ORIGIN ||= 'http://localhost:5173';

  const app = require('../../app');
  const prisma = require('../../db');
  const server = app.listen(0, '127.0.0.1');
  await new Promise(resolve => server.once('listening', resolve));
  const baseUrl = `http://127.0.0.1:${server.address().port}`;
  const request = (path, options = {}) => fetch(`${baseUrl}${path}`, options);
  const json = (method, body, token) => ({
    method,
    headers: {
      'content-type': 'application/json',
      ...(token ? { authorization: `Bearer ${token}` } : {})
    },
    body: JSON.stringify(body)
  });

  try {
    await prisma.remediationHistory.deleteMany();
    await prisma.assetVulnerability.deleteMany();
    await prisma.scan.deleteMany();
    await prisma.report.deleteMany();
    await prisma.asset.deleteMany();
    await prisma.vulnerability.deleteMany();
    await prisma.user.deleteMany();

    const protectedResponse = await request('/api/assets');
    assert.equal(protectedResponse.status, 401, 'protected endpoints reject anonymous requests');

    const registration = await request('/api/auth/register', json('POST', {
      name: 'Integration Test User',
      email: 'integration@example.test',
      password: 'Integration-Password-2026!',
      role: 'ADMIN'
    }));
    assert.equal(registration.status, 201);
    const registrationBody = await registration.json();
    assert.equal(registrationBody.user.role, 'OWNER', 'new signup receives ownership only of its newly created private workspace');

    const login = await request('/api/auth/login', json('POST', {
      email: 'integration@example.test',
      password: 'Integration-Password-2026!'
    }));
    assert.equal(login.status, 200);
    const loginBody = await login.json();
    assert.ok(loginBody.token);

    const authHeaders = { authorization: `Bearer ${loginBody.token}` };
    const assetsResponse = await request('/api/assets', { headers: authHeaders });
    assert.equal(assetsResponse.status, 200);
    assert.deepEqual(await assetsResponse.json(), []);

    const dashboardResponse = await request('/api/dashboard/stats', { headers: authHeaders });
    assert.equal(dashboardResponse.status, 200);
    const usersResponse = await request('/api/users', { headers: authHeaders });
    assert.equal(usersResponse.status, 200);
    const listedUsers = await usersResponse.json();
    assert.equal(listedUsers.length, 1);
    assert.equal(listedUsers[0].email, undefined, 'user directory does not expose email addresses');

    await prisma.organizationMembership.update({ where: { organization_id_user_id: { organization_id: registrationBody.user.organization.id, user_id: loginBody.user.id } }, data: { role: 'MEMBER' } });
    const importDenied = await request('/api/scans/import', {
      method: 'POST',
      headers: authHeaders
    });
    assert.equal(importDenied.status, 403, 'MEMBER users cannot import scanner reports');

    const user = await prisma.user.findUnique({ where: { email: 'integration@example.test' } });
    await prisma.organizationMembership.update({ where: { organization_id_user_id: { organization_id: registrationBody.user.organization.id, user_id: user.id } }, data: { role: 'ANALYST' } });
    await prisma.user.update({ where: { id: user.id }, data: { role: 'ANALYST' } });
    const analystLogin = await request('/api/auth/login', json('POST', {
      email: 'integration@example.test',
      password: 'Integration-Password-2026!'
    }));
    assert.equal(analystLogin.status, 200);
    const analystToken = (await analystLogin.json()).token;
    const form = new FormData();
    form.append('scannerName', 'integration-csv');
    form.append('fileType', 'csv');
    form.append('file', new Blob([
      'IP,Hostname,Title,CVE,Severity,CVSS\n192.0.2.45,imported-demo,Imported demo finding,CVE-2026-1234,High,8.1'
    ], { type: 'text/csv' }), 'integration.csv');
    const importResponse = await request('/api/scans/import', {
      method: 'POST',
      headers: { authorization: `Bearer ${analystToken}` },
      body: form
    });
    assert.equal(importResponse.status, 201);
    const importStats = (await importResponse.json()).stats;
    assert.equal(importStats.totalFound, 1);
    assert.equal(importStats.new, 1);
    assert.ok(await prisma.asset.findUnique({ where: { ip_address: '192.0.2.45' } }));

    const scanHistory = await request('/api/scans', { headers: authHeaders });
    assert.equal(scanHistory.status, 200);
    assert.equal((await scanHistory.json()).length, 1);

    const organizationId = registrationBody.user.organization.id;
    const asset = await prisma.asset.create({ data: { organization_id: organizationId, hostname: 'integration-host', ip_address: '192.0.2.44' } });
    const scan = await prisma.scan.create({ data: { organization_id: organizationId, scanner_name: 'integration-test', imported_by: user.id } });
    const vulnerability = await prisma.vulnerability.create({
      data: { organization_id: organizationId, title: '=SUM(1,1)', description: 'Synthetic test record only', severity: 'High', cvss_score: 8.1 }
    });
    const finding = await prisma.assetVulnerability.create({
      data: { organization_id: organizationId, asset_id: asset.id, vulnerability_id: vulnerability.id, scan_id: scan.id, status: 'Open', risk_score: 7.5 }
    });

    const invalidUpdate = await request(`/api/vulnerabilities/${finding.id}`, json('PUT', { status: 'Closed' }, loginBody.token));
    assert.equal(invalidUpdate.status, 400, 'unsupported remediation states are rejected');

    const update = await request(`/api/vulnerabilities/${finding.id}`, json('PUT', { status: 'In Progress' }, loginBody.token));
    assert.equal(update.status, 200);
    assert.equal((await update.json()).data.status, 'In Progress');

    const history = await prisma.remediationHistory.findMany({ where: { asset_vuln_id: finding.id } });
    assert.equal(history.length, 1, 'status changes are persisted with an audit record');
    assert.equal(history[0].old_status, 'Open');
    assert.equal(history[0].new_status, 'In Progress');
    assert.equal(history[0].changed_by, user.id);

    const csvResponse = await request('/api/reports/download?type=csv', { headers: authHeaders });
    assert.equal(csvResponse.status, 200);
    const csvText = await csvResponse.text();
    assert.ok(csvText.includes("'=SUM(1,1)"), 'CSV export neutralizes spreadsheet formula prefixes');

    const pdfResponse = await request('/api/reports/download?type=pdf', { headers: authHeaders });
    assert.equal(pdfResponse.status, 200);
    assert.ok(pdfResponse.headers.get('content-type').includes('application/pdf'));
    assert.ok((await pdfResponse.arrayBuffer()).byteLength > 0);

    const auditResponse = await request('/api/audit', { headers: authHeaders });
    assert.equal(auditResponse.status, 200);
    const audit = await auditResponse.json();
    assert.equal(audit.length, 1);
    assert.equal(audit[0].finding_id, finding.id);

    const badToken = await request('/api/assets', { headers: { authorization: 'Bearer invalid-token' } });
    assert.equal(badToken.status, 401);
  } finally {
    await new Promise(resolve => server.close(resolve));
    await prisma.$disconnect();
  }
});
