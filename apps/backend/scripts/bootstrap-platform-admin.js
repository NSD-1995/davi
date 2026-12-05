const {PrismaClient}=require('@prisma/client');
const {randomBytes}=require('node:crypto');
const bcrypt=require('bcryptjs');
async function bootstrap(db,email,password){
 if(!/^\S+@\S+\.\S+$/.test(email||''))throw Error('Set DAVI_BOOTSTRAP_EMAIL to a valid administrator email.');
 const temporaryPassword=password||'DAVI-'+randomBytes(15).toString('base64url');
 if(temporaryPassword.length<12)throw Error('The bootstrap password must contain at least 12 characters.');
 return db.$transaction(async tx=>{
  await tx.$executeRawUnsafe("SELECT pg_advisory_xact_lock(hashtext('davi-platform-bootstrap'))");
  if(await tx.user.count({where:{schoolId:null,roles:{some:{role:{code:'SUPER_ADMIN'}}}}}))throw Error('A platform administrator already exists. Use authenticated account recovery.');
  if(await tx.user.findFirst({where:{schoolId:null,email:email.trim().toLowerCase()}}))throw Error('This platform email is already assigned.');
  let role=await tx.role.findFirst({where:{schoolId:null,code:'SUPER_ADMIN',isActive:true}});
  if(!role)role=await tx.role.create({data:{name:'Super Admin',code:'SUPER_ADMIN',isSystem:true}});
  const user=await tx.user.create({data:{email:email.trim().toLowerCase(),firstName:'Platform',lastName:'Administrator',passwordHash:await bcrypt.hash(temporaryPassword,12),mustChangePassword:true,roles:{create:{roleId:role.id}}}});
  await tx.auditLog.create({data:{actorId:user.id,action:'PLATFORM_BOOTSTRAPPED',method:'CLI',path:'bootstrap-platform-admin',entityType:'User',entityId:user.id}});
  return {email:user.email,temporaryPassword,mustChangePassword:true};
 });
}
module.exports={bootstrap};
if(require.main===module){const db=new PrismaClient();bootstrap(db,process.env.DAVI_BOOTSTRAP_EMAIL,process.env.DAVI_BOOTSTRAP_PASSWORD).then(result=>console.log(JSON.stringify(result))).catch(error=>{console.error(error.message);process.exitCode=1;}).finally(()=>db.$disconnect());}
