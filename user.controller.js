const prisma=require('./db');
const getUsers=async(req,res)=>{
 try{
  const memberships=await prisma.organizationMembership.findMany({
   where:{organization_id:req.user.orgId},
   include:{user:{select:{id:true,name:true}}},
   orderBy:{user:{name:'asc'}}
  });
  return res.json(memberships.map(m=>({id:m.user.id,name:m.user.name,role:m.role})));
 }catch(error){console.error('Workspace member listing failed:',error);return res.status(500).json({message:'Unable to fetch workspace members.'});}
};
module.exports={getUsers};
