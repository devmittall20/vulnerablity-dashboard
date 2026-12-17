const test=require('node:test');
const assert=require('node:assert/strict');
const {calculateRiskScore,getSeverityFromCVSS}=require('./risk.service');
const {normalizeSeverity,parseBuffer}=require('./parser.service');
const {isValidEmail}=require('./email.validation');

test('scanner severity labels are mapped without collapsing High into Critical',()=>{
 assert.equal(normalizeSeverity('high'),'High');
 assert.equal(normalizeSeverity('critical'),'Critical');
 assert.equal(normalizeSeverity('4'),'Critical');
 assert.equal(normalizeSeverity('3'),'High');
 assert.equal(normalizeSeverity('medium'),'Medium');
});
test('CVSS thresholds produce expected severity',()=>{
 assert.equal(getSeverityFromCVSS(9.1),'Critical');
 assert.equal(getSeverityFromCVSS(8),'High');
 assert.equal(getSeverityFromCVSS(5),'Medium');
 assert.equal(getSeverityFromCVSS(2),'Low');
 assert.equal(getSeverityFromCVSS(null),'Low');
});
test('risk score remains within range and accounts for exposure',()=>{
 assert.equal(calculateRiskScore(10,'Critical','External'),10);
 assert.equal(calculateRiskScore(5,'Medium','External'),6);
 assert.equal(calculateRiskScore(5,'Low','Internal'),4);
});
test('email validation rejects malformed and excessively long input safely',()=>{
 assert.equal(isValidEmail('dev@example.com'),true);
 assert.equal(isValidEmail('not-an-email'),false);
 assert.equal(isValidEmail('a@@example.com'),false);
 assert.equal(isValidEmail('a@localhost'),false);
 assert.equal(isValidEmail('a'.repeat(250)+'@example.com'),false);
});
test('CSV parsing accepts an in-memory report buffer',async()=>{
 const csv=['IP,Hostname,Title,CVE,Severity,CVSS','192.0.2.10,demo-host,Demo finding,CVE-2025-1234,High,8.1'].join(String.fromCharCode(10));
 const rows=await parseBuffer(Buffer.from(csv),'csv');
 assert.equal(rows.length,1);
 assert.equal(rows[0].asset.ip_address,'192.0.2.10');
 assert.equal(rows[0].vulnerability.severity,'High');
 assert.equal(rows[0].vulnerability.cvss_score,8.1);
});
test('CSV parser normalizes common human-readable scanner headers',async()=>{
 const csv=['IP Address,Host Name,Vulnerability Title,CVE ID,Severity,CVSS Score,Operating System,Remediation Steps','192.0.2.12,edge-demo,Example issue,CVE-2025-5678,High,8.4,Linux,Apply vendor patch'].join(String.fromCharCode(10));
 const rows=await parseBuffer(Buffer.from(csv),'csv');
 assert.equal(rows.length,1);
 assert.equal(rows[0].asset.ip_address,'192.0.2.12');
 assert.equal(rows[0].asset.hostname,'edge-demo');
 assert.equal(rows[0].asset.os,'Linux');
 assert.equal(rows[0].vulnerability.title,'Example issue');
 assert.equal(rows[0].vulnerability.cve_id,'CVE-2025-5678');
 assert.equal(rows[0].vulnerability.cvss_score,8.4);
 assert.equal(rows[0].vulnerability.remediation_steps,'Apply vendor patch');
});
test('empty CSV report is rejected without fabricating findings',async()=>{
 const csv=['IP,Hostname,Title'].join(String.fromCharCode(10));
 await assert.rejects(()=>parseBuffer(Buffer.from(csv),'csv'),/No supported vulnerability records/);
});
test('XML parsing accepts a Nessus-style report buffer',async()=>{
 const xml='<NessusClientData_v2><Report><ReportHost name="192.0.2.11"><HostProperties><tag name="host-fqdn">demo-host</tag></HostProperties><ReportItem pluginName="Demo issue" severity="3"><risk_factor>High</risk_factor><description>Example only</description></ReportItem></ReportHost></Report></NessusClientData_v2>';
 const rows=await parseBuffer(Buffer.from(xml),'xml');
 assert.equal(rows.length,1);
 assert.equal(rows[0].vulnerability.title,'Demo issue');
 assert.equal(rows[0].vulnerability.severity,'High');
});
