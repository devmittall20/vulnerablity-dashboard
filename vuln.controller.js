const prisma=require('./db');
const VALID_STATUSES=new Set(['Open','Assigned','In Progress','Resolved','Verified','Risk Accepted']);
const getVulnerabilities=async(req,res)=>{
 try{const data=await prisma.assetVulnerability.findMany({include:{vulnerability:true,asset:true,user:{select:{id:true,name:true,email:true}}},orderBy:{risk_score:'desc'}});return res.json(data);}
 catch(error){console.error('Vulnerability listing failed:',error);return res.status(500).json({message:'Unable to fetch vulnerabilities.'});}
};
const updateVulnerability=async(req,res)=>{
 try{
  const {id}=req.params,{status,assigned_to,due_date}=req.body;
  if(status!==undefined&&!VALID_STATUSES.has(status))return res.status(400).json({message:'Unsupported remediation status.'});
  const normalizedAssignee=assigned_to===''?null:assigned_to;
  if(normalizedAssignee!==undefined&&normalizedAssignee!==null){
   const assignee=await prisma.user.findUnique({where:{id:assigned_to},select:{id:true}});
   if(!assignee)return res.status(400).json({message:'Selected assignee does not exist.'});
  }
  let parsedDueDate;
  if(due_date!==undefined){parsedDueDate=due_date?new Date(due_date):null;if(parsedDueDate&&!Number.isFinite(parsedDueDate.getTime()))return res.status(400).json({message:'Due date is invalid.'});}
  const updated=await prisma.$transaction(async tx=>{
   const current=await tx.assetVulnerability.findUnique({where:{id}});
   if(!current)return null;
   const record=await tx.assetVulnerability.update({where:{id},data:{status:status??current.status,assigned_to:normalizedAssignee===undefined?current.assigned_to:normalizedAssignee,due_date:due_date===undefined?current.due_date:parsedDueDate}});
   if(status&&status!==current.status)await tx.remediationHistory.create({data:{asset_vuln_id:id,changed_by:req.user.id,old_status:current.status,new_status:status,notes:'Status updated from the vulnerability dashboard.'}});
   return record;
  });
  if(!updated)return res.status(404).json({message:'Vulnerability record not found.'});
  return res.json({message:'Vulnerability updated successfully.',data:updated});
 }catch(error){console.error('Vulnerability update failed:',error);return res.status(500).json({message:'Unable to update vulnerability.'});}
};
module.exports={getVulnerabilities,updateVulnerability};
