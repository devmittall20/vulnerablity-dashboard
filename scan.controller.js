const prisma=require('./db');
const {parseBuffer}=require('./parser.service');
const {calculateRiskScore,getSeverityFromCVSS,generateTags}=require('./risk.service');
const path=require('node:path');
const uploadScan=async(req,res)=>{
 try{
  if(!req.file?.buffer)return res.status(400).json({message:'Choose a scan file to upload.'});
  const scannerName=String(req.body.scannerName||'').trim().slice(0,80),fileType=String(req.body.fileType||'').toLowerCase();
  if(!scannerName||!['xml','csv'].includes(fileType))return res.status(400).json({message:'A scanner name and supported file format are required.'});
  const ext=path.extname(req.file.originalname).toLowerCase();
  if((fileType==='csv'&&ext!=='.csv')||(fileType==='xml'&&!['.xml','.nessus'].includes(ext)))return res.status(400).json({message:'Selected format does not match the uploaded file extension.'});
  const rows=await parseBuffer(req.file.buffer,fileType);
  const result=await prisma.$transaction(async tx=>{
   const scan=await tx.scan.create({data:{organization_id:req.user.orgId,scanner_name:scannerName,imported_by:req.user.id}});
   let created=0,refreshed=0;
   for(const item of rows){
    let asset=await tx.asset.findFirst({where:{organization_id:req.user.orgId,ip_address:item.asset.ip_address}});
    if(!asset)asset=await tx.asset.create({data:{organization_id:req.user.orgId,ip_address:item.asset.ip_address,hostname:item.asset.hostname,os:item.asset.os||null}});
    else asset=await tx.asset.update({where:{id:asset.id},data:{hostname:item.asset.hostname,os:item.asset.os||undefined}});
    let vuln=await tx.vulnerability.findFirst({where:{organization_id:req.user.orgId,title:item.vulnerability.title,cve_id:item.vulnerability.cve_id}});
    if(!vuln)vuln=await tx.vulnerability.create({data:{organization_id:req.user.orgId,title:item.vulnerability.title,cve_id:item.vulnerability.cve_id,severity:item.vulnerability.severity||getSeverityFromCVSS(item.vulnerability.cvss_score),cvss_score:item.vulnerability.cvss_score,description:item.vulnerability.description,remediation_steps:item.vulnerability.remediation_steps,tags:generateTags(item.vulnerability.description)}});
    const risk=calculateRiskScore(vuln.cvss_score,asset.criticality,asset.exposure);
    const existing=await tx.assetVulnerability.findFirst({where:{organization_id:req.user.orgId,asset_id:asset.id,vulnerability_id:vuln.id}});
    if(!existing){await tx.assetVulnerability.create({data:{organization_id:req.user.orgId,asset_id:asset.id,vulnerability_id:vuln.id,scan_id:scan.id,status:'Open',risk_score:risk}});created++;}
    else{await tx.assetVulnerability.update({where:{id:existing.id},data:{scan_id:scan.id,risk_score:risk}});refreshed++;}
   }
   return {scanId:scan.id,totalFound:rows.length,new:created,updated:refreshed};
  });
  return res.status(201).json({message:'Scan imported successfully.',stats:result});
 }catch(error){console.error('Scan import failed:',error);const invalid=/No supported|malformed|Unsupported file|Selected format/.test(error.message||'');return res.status(invalid?422:500).json({message:invalid?error.message:'Unable to process the scan file.'});}
};
const getScanHistory=async(req,res)=>{
 try{
  const scans=await prisma.scan.findMany({where:{organization_id:req.user.orgId},include:{user:{select:{name:true}},_count:{select:{vulnerabilities:true}}},orderBy:{scan_date:'desc'},take:100});
  return res.json(scans);
 }catch(error){console.error('Scan history failed:',error);return res.status(500).json({message:'Unable to fetch scan history.'});}
};
module.exports={uploadScan,getScanHistory};
