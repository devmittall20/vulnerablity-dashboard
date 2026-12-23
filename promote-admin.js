require('dotenv').config();
const prisma=require('./db');
async function promoteAdmin(){
 const email=String(process.env.ADMIN_EMAIL||'').trim().toLowerCase();
 const organizationId=String(process.env.ADMIN_ORG_ID||'').trim();
 if(!email)throw new Error('Set ADMIN_EMAIL to the exact existing account that should receive administrator access.');
 const user=await prisma.user.findUnique({where:{email}});
 if(!user)throw new Error('No account found for ADMIN_EMAIL. Create and verify the account first.');
 const memberships=await prisma.organizationMembership.findMany({where:{user_id:user.id}});
 if(!memberships.length)throw new Error('Account has no workspace membership. Run the reviewed workspace backfill first.');
 const membership=organizationId?memberships.find(m=>m.organization_id===organizationId):(memberships.length===1?memberships[0]:null);
 if(!membership)throw new Error('Set ADMIN_ORG_ID to one of this account\'s workspace IDs when it belongs to multiple workspaces.');
 if(membership.role==='OWNER')throw new Error('This account is already a workspace OWNER; no promotion is required.');
 await prisma.organizationMembership.update({where:{id:membership.id},data:{role:'ADMIN'}});
 await prisma.user.update({where:{id:user.id},data:{role:'ADMIN'}});
 console.log(`Administrator role granted to ${user.name} in workspace ${membership.organization_id}.`);
}
promoteAdmin().catch(error=>{console.error(error.message);process.exitCode=1;}).finally(()=>prisma.$disconnect());
