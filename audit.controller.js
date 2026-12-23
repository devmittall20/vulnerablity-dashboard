const prisma=require('./db');
const getAuditTrail=async(req,res)=>{
 try{
  const entries=await prisma.remediationHistory.findMany({
   where:{organization_id:req.user.orgId},
   include:{user:{select:{id:true,name:true}},assetVuln:{include:{asset:{select:{hostname:true,ip_address:true}},vulnerability:{select:{title:true,cve_id:true,severity:true}}}}},
   orderBy:{created_at:'desc'},take:200
  });
  return res.json(entries.map(e=>({id:e.id,created_at:e.created_at,actor:e.user?.name||'Unknown user',old_status:e.old_status,new_status:e.new_status,notes:e.notes,asset:e.assetVuln?.asset,vulnerability:e.assetVuln?.vulnerability,finding_id:e.asset_vuln_id})));
 }catch(error){console.error('Audit trail failed:',error);return res.status(500).json({message:'Unable to fetch audit trail.'});}
};
module.exports={getAuditTrail};
