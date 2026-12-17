const prisma=require('./db');
const getAssets=async(req,res)=>{
 try{
  const assets=await prisma.asset.findMany({where:{organization_id:req.user.orgId},include:{vulnerabilities:{where:{organization_id:req.user.orgId},include:{vulnerability:true}}},orderBy:{created_at:'desc'}});
  const data=assets.map(asset=>{
   const findings=asset.vulnerabilities;
   const open=findings.filter(v=>!['Resolved','Verified','Risk Accepted'].includes(v.status));
   return {id:asset.id,hostname:asset.hostname,ip_address:asset.ip_address,os:asset.os,criticality:asset.criticality,exposure:asset.exposure,created_at:asset.created_at,total_findings:findings.length,open_findings:open.length,critical_findings:open.filter(v=>v.vulnerability.severity==='Critical').length,high_findings:open.filter(v=>v.vulnerability.severity==='High').length,aggregate_risk:Number(open.reduce((sum,v)=>sum+v.risk_score,0).toFixed(2))};
  });
  return res.json(data);
 }catch(error){console.error('Asset listing failed:',error);return res.status(500).json({message:'Unable to fetch assets.'});}
};
module.exports={getAssets};
