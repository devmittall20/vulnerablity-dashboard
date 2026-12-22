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
    assert.equal(user.role, 'MEMBER', 'global user record does not grant workspace privileges');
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
    assert.ok(await prisma.asset.findFirst({ where: { organization_id: registrationBody.user.organization.id, ip_address: '192.0.2.45' } }));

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


    // A second tenant may use the same private asset identifier without seeing the first tenant's records.
    const secondEmail = 'second-tenant@example.test';
    const secondRegistration = await request('/api/auth/register', json('POST', {
      name: 'Second Tenant User',
      email: secondEmail,
      password: 'Second-Tenant-Password-2026!'
    }));
    assert.equal(secondRegistration.status, 201);
    const secondOrgId = (await secondRegistration.json()).user.organization.id;
    const secondLoginResponse = await request('/api/auth/login', json('POST', {
      email: secondEmail,
      password: 'Second-Tenant-Password-2026!'
    }));
    assert.equal(secondLoginResponse.status, 200);
    const secondLogin = await secondLoginResponse.json();
    const secondHeaders = { authorization: `Bearer ${secondLogin.token}` };

    const secondAsset = await prisma.asset.create({
      data: { organization_id: secondOrgId, hostname: 'second-tenant-host', ip_address: '192.0.2.44' }
    });
    const secondScan = await prisma.scan.create({
      data: { organization_id: secondOrgId, scanner_name: 'second-tenant-scan', imported_by: secondLogin.user.id }
    });
    const secondVulnerability = await prisma.vulnerability.create({
      data: { organization_id: secondOrgId, title: 'Second tenant private finding', description: 'Private fixture', severity: 'Medium' }
    });
    const secondFinding = await prisma.assetVulnerability.create({
      data: { organization_id: secondOrgId, asset_id: secondAsset.id, vulnerability_id: secondVulnerability.id, scan_id: secondScan.id, status: 'Open', risk_score: 4.2 }
    });

    // Database composite foreign keys must reject cross-organization relations,
    // even when a caller bypasses the HTTP-layer tenant checks.
    const expectForeignKeyRejection = async (operation, label) => {
      await assert.rejects(operation, error => {
        assert.equal(error.code, 'P2003', label);
        return true;
      }, label);
    };
    await expectForeignKeyRejection(
      () => prisma.assetVulnerability.create({
        data: { organization_id: organizationId, asset_id: secondAsset.id, vulnerability_id: vulnerability.id, scan_id: scan.id }
      }),
      'database rejects a finding linked to another organization asset'
    );
    await expectForeignKeyRejection(
      () => prisma.assetVulnerability.create({
        data: { organization_id: organizationId, asset_id: asset.id, vulnerability_id: secondVulnerability.id, scan_id: scan.id }
      }),
      'database rejects a finding linked to another organization vulnerability'
    );
    await expectForeignKeyRejection(
      () => prisma.assetVulnerability.create({
        data: { organization_id: organizationId, asset_id: asset.id, vulnerability_id: vulnerability.id, scan_id: secondScan.id }
      }),
      'database rejects a finding linked to another organization scan'
    );
    await expectForeignKeyRejection(
      () => prisma.remediationHistory.create({
        data: { organization_id: organizationId, asset_vuln_id: secondFinding.id, changed_by: user.id, old_status: 'Open', new_status: 'Resolved' }
      }),
      'database rejects remediation history linked to another organization finding'
    );

    const firstAssets = await (await request('/api/assets', { headers: authHeaders })).json();
    assert.ok(firstAssets.some(item => item.hostname === 'integration-host'));
    assert.ok(!firstAssets.some(item => item.hostname === 'second-tenant-host'));
    const secondAssets = await (await request('/api/assets', { headers: secondHeaders })).json();
    assert.deepEqual(secondAssets.map(item => item.hostname), ['second-tenant-host']);

    const firstFindings = await (await request('/api/vulnerabilities', { headers: authHeaders })).json();
    assert.ok(firstFindings.some(item => item.id === finding.id));
    assert.ok(!firstFindings.some(item => item.id === secondFinding.id));
    const secondFindings = await (await request('/api/vulnerabilities', { headers: secondHeaders })).json();
    assert.deepEqual(secondFindings.map(item => item.id), [secondFinding.id]);

    const crossTenantUpdate = await request(`/api/vulnerabilities/${secondFinding.id}`, json('PUT', { status: 'Resolved' }, analystToken));
    assert.equal(crossTenantUpdate.status, 404, 'a tenant cannot mutate another tenant\'s finding');
    const secondMembers = await (await request('/api/users', { headers: secondHeaders })).json();
    assert.deepEqual(secondMembers.map(item => item.id), [secondLogin.user.id]);
    const secondScans = await (await request('/api/scans', { headers: secondHeaders })).json();
    assert.equal(secondScans.length, 1);
    const crossTenantAssignment = await request(`/api/vulnerabilities/${finding.id}`, json('PUT', { assigned_to: secondLogin.user.id }, analystToken));
    assert.equal(crossTenantAssignment.status, 400, 'assignees must be members of the finding workspace');
    const secondAudit = await (await request('/api/audit', { headers: secondHeaders })).json();
    assert.deepEqual(secondAudit, []);
    const secondDashboard = await (await request('/api/dashboard/stats', { headers: secondHeaders })).json();
    assert.equal(secondDashboard.summary.total, 1);
    const secondCsv = await (await request('/api/reports/download?type=csv', { headers: secondHeaders })).text();
    assert.ok(secondCsv.includes('Second tenant private finding'));
    assert.ok(!secondCsv.includes('=SUM(1,1)'));

    // Only workspace owners and administrators may create invitations.
    const analystInviteDenied = await request('/api/workspaces/invitations', {
      ...json('POST', { email: 'unauthorized-invite@example.test', role: 'MEMBER' }, analystToken)
    });
    assert.equal(analystInviteDenied.status, 403);

    await prisma.organizationMembership.update({
      where: { organization_id_user_id: { organization_id: organizationId, user_id: user.id } },
      data: { role: 'OWNER' }
    });
    // Pending invitations can be listed and revoked only inside the active workspace.
    const thirdEmail = 'revoked-invite@example.test';
    const thirdRegistration = await request('/api/auth/register', json('POST', {
      name: 'Revoked Invite User',
      email: thirdEmail,
      password: 'Revoked-Invite-Password-2026!'
    }));
    assert.equal(thirdRegistration.status, 201);
    const revocableResponse = await request('/api/workspaces/invitations', {
      ...json('POST', { email: thirdEmail, role: 'MEMBER' }, analystToken)
    });
    assert.equal(revocableResponse.status, 201);
    const revocable = await revocableResponse.json();
    const pendingResponse = await request('/api/workspaces/invitations', { headers: authHeaders });
    assert.equal(pendingResponse.status, 200);
    assert.ok((await pendingResponse.json()).some(item => item.id === revocable.invitation.id));
    const revokedResponse = await request(`/api/workspaces/invitations/${revocable.invitation.id}/revoke`, json('POST', {}, analystToken));
    assert.equal(revokedResponse.status, 200);
    const revokedAcceptance = await request('/api/workspaces/invitations/accept', json('POST', { token: revocable.token }, (await (await request('/api/auth/login', json('POST', { email: thirdEmail, password: 'Revoked-Invite-Password-2026!' }))).json()).token));
    assert.equal(revokedAcceptance.status, 400, 'revoked invitations cannot be accepted');
    const duplicateRevocation = await request(`/api/workspaces/invitations/${revocable.invitation.id}/revoke`, json('POST', {}, analystToken));
    assert.equal(duplicateRevocation.status, 404, 'revocation is idempotently rejected after the invitation is no longer pending');

    // Invite an existing account, accept once, then switch only through a verified membership.
    await prisma.organizationMembership.update({
      where: { organization_id_user_id: { organization_id: organizationId, user_id: user.id } },
      data: { role: 'OWNER' }
    });
    const invitationResponse = await request('/api/workspaces/invitations', {
      ...json('POST', { email: secondEmail, role: 'MEMBER' }, analystToken)
    });
    assert.equal(invitationResponse.status, 201);
    const expiredInvitationResponse = await request('/api/workspaces/invitations', {
      ...json('POST', { email: secondEmail, role: 'MEMBER' }, analystToken)
    });
    assert.equal(expiredInvitationResponse.status, 201);
    const expiredInvitation = await expiredInvitationResponse.json();
    await prisma.organizationInvitation.update({ where: { token_hash: require('node:crypto').createHash('sha256').update(expiredInvitation.token).digest('hex') }, data: { expires_at: new Date(Date.now() - 1000) } });
    const expiredAcceptance = await request('/api/workspaces/invitations/accept', json('POST', { token: expiredInvitation.token }, secondLogin.token));
    assert.equal(expiredAcceptance.status, 400, 'expired invitations are rejected');

    const invitation = await invitationResponse.json();
    assert.ok(invitation.token);
    // Two simultaneous claims must produce exactly one successful membership creation.
    const concurrentAcceptances = await Promise.all([
      request('/api/workspaces/invitations/accept', json('POST', { token: invitation.token }, secondLogin.token)),
      request('/api/workspaces/invitations/accept', json('POST', { token: invitation.token }, secondLogin.token))
    ]);
    const acceptanceStatuses = concurrentAcceptances.map(response => response.status).sort((a, b) => a - b);
    assert.deepEqual(acceptanceStatuses, [201, 409], 'concurrent invitation claims allow exactly one acceptance');
    const accepted = concurrentAcceptances.find(response => response.status === 201);
    assert.equal((await accepted.json()).organizationId, organizationId);
    const replayedInvitation = await request('/api/workspaces/invitations/accept', json('POST', { token: invitation.token }, secondLogin.token));
    assert.equal(replayedInvitation.status, 400, 'an invitation cannot be accepted again after the winning claim');

    const joinedLoginResponse = await request('/api/auth/login', json('POST', {
      email: secondEmail,
      password: 'Second-Tenant-Password-2026!',
      organizationId
    }));
    assert.equal(joinedLoginResponse.status, 200);
    const joinedLogin = await joinedLoginResponse.json();
    assert.equal(joinedLogin.user.role, 'MEMBER');
    assert.equal(joinedLogin.user.organization.id, organizationId);

    const switched = await request('/api/workspaces/switch', json('POST', { organizationId: secondOrgId }, joinedLogin.token));
    assert.equal(switched.status, 200);
    const switchedBody = await switched.json();
    assert.equal(switchedBody.user.organization.id, secondOrgId);
    assert.equal(switchedBody.user.role, 'OWNER');
    const workspaces = await (await request('/api/workspaces', { headers: { authorization: `Bearer ${switchedBody.token}` } })).json();
    assert.equal(workspaces.length, 2);

    const badToken = await request('/api/assets', { headers: { authorization: 'Bearer invalid-token' } });
    assert.equal(badToken.status, 401);
  } finally {
    await new Promise(resolve => server.close(resolve));
    await prisma.$disconnect();
  }
});
