// Explicit maintenance action. Refuses adopted, resource-linked or active syllabuses.
require('../dist/environment');
const {PrismaClient}=require('@prisma/client'),fs=require('node:fs/promises'),path=require('node:path');
(async()=>{if(!process.argv.includes('--apply'))throw Error('Use --apply only for an explicitly authorized cleanup.');const db=new PrismaClient();try{
 const result=await db.$transaction(async tx=>{
  await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext('DAVI_GLOBAL:curriculum-jobs'))`;
  const templates=await tx.curriculumTemplate.findMany({include:{versions:{include:{reviews:true,_count:{select:{adoptions:true,resources:true}}}}}}),versions=templates.flatMap(t=>t.versions),ids=versions.map(v=>v.id);
  if(!ids.length)return {deletedTemplates:0,deletedVersions:0};
  if(versions.some(v=>!['DRAFT','IN_REVIEW'].includes(v.status)||v._count.adoptions||v._count.resources))throw Error('Cleanup stopped: a syllabus is published/approved, adopted or has resources.');
  const jobs=await tx.aiGeneration.findMany({where:{OR:ids.map(id=>({input:{path:['versionId'],equals:id}}))}});
  if(jobs.some(j=>['PENDING','PROCESSING'].includes(j.generationStatus)))throw Error('Cleanup stopped: generation jobs are still active.');
  const directory=path.resolve(__dirname,'../../../output/curriculum-backups');await fs.mkdir(directory,{recursive:true});const backup=path.join(directory,'before-cleanup-'+new Date().toISOString().replace(/[:.]/g,'-')+'.json');
  await fs.writeFile(backup,JSON.stringify({createdAt:new Date().toISOString(),reason:'User requested removal of all older syllabuses',templates,jobs},null,2),{flag:'wx',mode:0o600});
  await tx.curriculumReview.deleteMany({where:{versionId:{in:ids}}});
  await tx.aiGeneration.deleteMany({where:{id:{in:jobs.map(j=>j.id)}}});
  await tx.curriculumVersion.deleteMany({where:{id:{in:ids}}});
  await tx.curriculumTemplate.deleteMany({where:{id:{in:templates.map(t=>t.id)}}});
  return {deletedTemplates:templates.length,deletedVersions:ids.length,deletedGenerationRecords:jobs.length,backup};
 },{timeout:30000});console.log(JSON.stringify(result));
 }finally{await db.$disconnect();}})().catch(e=>{console.error(e.message);process.exitCode=1;});
