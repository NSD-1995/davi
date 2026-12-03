require('reflect-metadata');
const {test}=require('node:test'),assert=require('node:assert/strict'),{randomUUID}=require('node:crypto');
const {PrismaClient}=require('@prisma/client');
const {CurriculumService}=require('../dist/curriculum/curriculum.service');
const {CurriculumImportController}=require('../dist/curriculum/curriculum-import.controller');
const {sampleCurriculum}=require('../dist/curriculum/curriculum-seeds');
test('catalogue upload, educator review, immutable publication and source-preserving draft lifecycle', {skip:process.env.DAVI_CURRICULUM_DB_TEST!=='1',timeout:60000},async()=>{
 const db=new PrismaClient(),rollback=new Error('ROLLBACK_CATALOGUE_TEST');
 try{await assert.rejects(db.$transaction(async tx=>{
  const client=new Proxy(tx,{get:(target,key)=>key==='$transaction'?async fn=>fn(client):target[key]});
  const unique=randomUUID(),root=await tx.user.create({data:{email:unique+'@fixture.invalid',passwordHash:'not-a-login',firstName:'Educator',lastName:'Fixture',mustChangePassword:false}});
  const role=await tx.role.create({data:{code:'SUPER_ADMIN',name:unique}});await tx.userRole.create({data:{userId:root.id,roleId:role.id}});
  const service=new CurriculumService(client,{},{}),bytes=new Map(),storage={put:async(k,v)=>bytes.set(k,v),get:async k=>bytes.get(k),remove:async k=>bytes.delete(k)};
  const imports=new CurriculumImportController(service,{},storage),content=sampleCurriculum();content.categories[0].domains=[];
  const template=await service.createTemplate(root,{code:'TEST_'+unique.replaceAll('-',''),name:'Uploaded curriculum',description:'Prepared DAVI fixture',reviewerIds:[root.id],content});let version=template.versions[0];
  const source=Buffer.from('Subject: Mathematics\nUnit 1: Counting\nCount three large blocks with adult support.');
  await imports.import({user:root},version.id,{originalname:'prepared.txt',buffer:source},{structure:'true',revision:String(version.revision)});
  version=await service.version(root,version.id);assert.equal(version.status,'DRAFT');assert.equal(version.content.categories[0].domains[0].subjects[0].units[0].topics[0].description,'Count three large blocks with adult support.');
  const catalogue=await service.templates(root),row=catalogue.find(t=>t.id===template.id).versions[0];assert.ok(row.updatedAt);assert.deepEqual(row.languages,content.languages);assert.equal(row.topicCount,1);
  await assert.rejects(service.transition(root,version.id,{revision:version.revision,action:'PUBLISH'}),/Cannot/);
  version=await service.transition(root,version.id,{revision:version.revision,action:'SUBMIT'});
  await assert.rejects(service.transition(root,version.id,{revision:version.revision,action:'APPROVE'}),/qualified educator/);
  version=await service.transition(root,version.id,{revision:version.revision,action:'APPROVE',qualifiedEducator:true,qualification:'Experienced early years educator',notes:'Verified extraction against the original.'});
  version=await service.transition(root,version.id,{revision:version.revision,action:'PUBLISH'});
  await assert.rejects(service.saveVersion(root,version.id,{revision:version.revision,content}),/unchanged draft/);
  await assert.rejects(imports.import({user:root},version.id,{originalname:'prepared.txt',buffer:source},{structure:'true',revision:String(version.revision)}),/new draft/);
  const draft=await service.newVersion(root,version.id,{label:'1.1'});assert.deepEqual(draft.content,version.content);assert.equal(draft.status,'DRAFT');
  const copied=await tx.aiGeneration.findFirst({where:{feature:'CURRICULUM_SOURCE',input:{path:['versionId'],equals:draft.id}}});assert.ok(copied);assert.deepEqual(await storage.get(copied.output.storageKey),source);
  const audits=await tx.auditLog.findMany({where:{entityId:version.id}});assert.ok(audits.some(a=>a.action==='CURRICULUM_SOURCE_UPLOADED'));assert.ok(audits.some(a=>a.action==='CURRICULUM_PUBLISH'));
  await service.deleteVersion(root,version.id,{revision:version.revision});
  const deleted=await service.version(root,version.id);assert.equal(deleted.status,'ARCHIVED');assert.deepEqual(deleted.content,version.content);
  assert.equal((await service.catalog(root)).some(v=>v.id===version.id),false);
  assert.equal(await tx.aiGeneration.count({where:{feature:'CURRICULUM_SOURCE',input:{path:['versionId'],equals:version.id}}}),1);
  await assert.rejects(service.saveVersion(root,version.id,{revision:deleted.revision,content}),/unchanged draft/);
  throw rollback;
 },{timeout:50000}),e=>e===rollback);}finally{await db.$disconnect();}
});
