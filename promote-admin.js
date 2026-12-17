require('dotenv').config();
const prisma=require('./db');
async function promoteAdmin(){
 const email=String(process.env.ADMIN_EMAIL||'').trim().toLowerCase();
 if(!email)throw new Error('Set ADMIN_EMAIL to the exact existing account that should receive administrator access.');
 const user=await prisma.user.findUnique({where:{email}});
 if(!user)throw new Error('No account found for ADMIN_EMAIL. Create and verify the account first.');
 const updated=await prisma.user.update({where:{id:user.id},data:{role:'ADMIN'}});
 console.log(`Administrator role granted to account: ${updated.name} (${updated.id})`);
}
promoteAdmin().catch(error=>{console.error(error.message);process.exitCode=1;}).finally(()=>prisma.$disconnect());
