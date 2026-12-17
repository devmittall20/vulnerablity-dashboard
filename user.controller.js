const prisma=require('./db');
const getUsers=async(_req,res)=>{
 try{
  const users=await prisma.user.findMany({select:{id:true,name:true,role:true},orderBy:{name:'asc'}});
  return res.json(users);
 }catch(error){console.error('User listing failed:',error);return res.status(500).json({message:'Unable to fetch users.'});}
};
module.exports={getUsers};
