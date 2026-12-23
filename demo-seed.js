require('dotenv').config();
const prisma=require('./db');
const {calculateRiskScore}=require('./risk.service');

const demoAssets=[
 {hostname:'demo-public-web-01',ip_address:'192.0.2.10',os:'Ubuntu Linux (synthetic)',criticality:'Critical',exposure:'External'},
 {hostname:'demo-api-01',ip_address:'192.0.2.11',os:'Debian Linux (synthetic)',criticality:'High',exposure:'External'},
 {hostname:'demo-internal-db-01',ip_address:'192.0.2.12',os:'Linux (synthetic)',criticality:'High',exposure:'Internal'}
];
const demoFindings=[
 {key:'DEMO-WEB-HEADER',title:'Demo: Missing browser security headers',severity:'Medium',cvss:5.3,asset:'192.0.2.10',status:'Open',days:30,steps:'Configure Content-Security-Policy, X-Content-Type-Options, and an appropriate Referrer-Policy. Validate the policy in a staging environment.'},
 {key:'DEMO-WEB-SSL',title:'Demo: Weak TLS configuration',severity:'High',cvss:8.1,asset:'192.0.2.10',status:'In Progress',days:7,steps:'Review the TLS configuration, disable obsolete protocol versions and weak cipher suites, and verify the resulting configuration with an approved scanner.'},
 {key:'DEMO-API-AUTH',title:'Demo: Inadequate API authentication controls',severity:'Critical',cvss:9.4,asset:'192.0.2.11',status:'Open',days:1,steps:'Require authentication for protected routes, enforce authorization on every request, rotate exposed credentials, and add automated access-control regression tests.'},
 {key:'DEMO-API-INPUT',title:'Demo: Insufficient input validation',severity:'High',cvss:7.5,asset:'192.0.2.11',status:'Assigned',days:7,steps:'Apply schema validation at the API boundary, reject unexpected fields, use parameterized database access, and add negative test cases.'},
 {key:'DEMO-DB-PATCH',title:'Demo: Database patch review required',severity:'Low',cvss:3.1,asset:'192.0.2.12',status:'Resolved',days:-2,steps:'Review vendor security advisories, apply approved maintenance updates, and record the validation evidence.'}
];
async function main(){
 if(process.env.NODE_ENV==='production')throw new Error('Demo seeding is disabled in production.');
 if(process.env.ENABLE_DEMO_SEED!=='true')throw new Error('Set ENABLE_DEMO_SEED=true to confirm creation of clearly labelled synthetic demo records.');
 const email=String(process.env.DEMO_USER_EMAIL||'').trim().toLowerCase();
 if(!email)throw new Error('Set DEMO_USER_EMAIL to an existing local account. The seed script does not create demo credentials.');
 const user=await prisma.user.findUnique({where:{email}});
 if(!user)throw new Error('DEMO_USER_EMAIL must belong to an existing account.');
 const membership=await prisma.organizationMembership.findFirst({where:{user_id:user.id},orderBy:{created_at:'asc'}});
 if(!membership)throw new Error('DEMO_USER_EMAIL must belong to a workspace. Run the workspace backfill if this is a legacy account.');
 const organizationId=membership.organization_id;
 const scan=await prisma.scan.findFirst({where:{organization_id:organizationId,scanner_name:'VulnTrack Synthetic Demo Dataset',imported_by:user.id}});
 const scanRecord=scan?await prisma.scan.update({where:{id:scan.id},data:{scan_date:new Date()}}):await prisma.scan.create({data:{organization_id:organizationId,scanner_name:'VulnTrack Synthetic Demo Dataset',imported_by:user.id}});
 const assets={};
 for(const item of demoAssets){
  const existing=await prisma.asset.findFirst({where:{organization_id:organizationId,ip_address:item.ip_address}});
  assets[item.ip_address]=existing
   ? await prisma.asset.update({where:{id:existing.id},data:item})
   : await prisma.asset.create({data:{...item,organization_id:organizationId}});
 }
 await prisma.$transaction(async tx=>{
  for(const item of demoFindings){
   let vuln=await tx.vulnerability.findFirst({where:{organization_id:organizationId,title:item.title}});
   const data={organization_id:organizationId,cve_id:null,title:item.title,description:'SYNTHETIC DEMO RECORD — not a real vulnerability report or a claim about a real system.',severity:item.severity,cvss_score:item.cvss,remediation_steps:item.steps,tags:'DEMO, SYNTHETIC'};
   vuln=vuln?await tx.vulnerability.update({where:{id:vuln.id},data}):await tx.vulnerability.create({data});
   const asset=assets[item.asset];
   const due=new Date();due.setDate(due.getDate()+item.days);
   const existingLink=await tx.assetVulnerability.findFirst({where:{organization_id:organizationId,asset_id:asset.id,vulnerability_id:vuln.id}});
   const link=existingLink
    ? await tx.assetVulnerability.update({where:{id:existingLink.id},data:{scan_id:scanRecord.id,status:item.status,due_date:due,risk_score:calculateRiskScore(item.cvss,asset.criticality,asset.exposure)}})
    : await tx.assetVulnerability.create({data:{organization_id:organizationId,asset_id:asset.id,vulnerability_id:vuln.id,scan_id:scanRecord.id,status:item.status,due_date:due,risk_score:calculateRiskScore(item.cvss,asset.criticality,asset.exposure)}});
   if(item.status!=='Open'){
    const note='SYNTHETIC DEMO EVENT — illustrative remediation workflow only.';
    const prior=await tx.remediationHistory.findFirst({where:{organization_id:organizationId,asset_vuln_id:link.id,notes:note}});
    if(!prior)await tx.remediationHistory.create({data:{organization_id:organizationId,asset_vuln_id:link.id,changed_by:user.id,old_status:'Open',new_status:item.status,notes:note}});
   }
  }
 });
 console.log('Synthetic demo dataset created/updated. All demo findings are explicitly labelled DEMO and use reserved documentation IP ranges.');
}
main().catch(error=>{console.error(error.message);process.exitCode=1;}).finally(()=>prisma.$disconnect());
