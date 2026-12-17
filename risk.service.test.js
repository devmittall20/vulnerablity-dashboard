const test=require('node:test');
const assert=require('node:assert/strict');
const {calculateRiskScore,getSeverityFromCVSS}=require('./risk.service');
const {normalizeSeverity}=require('./parser.service');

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
