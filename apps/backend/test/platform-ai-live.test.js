require('reflect-metadata');
const {test}=require('node:test'),assert=require('node:assert/strict'),{randomUUID}=require('node:crypto'),{z}=require('zod');
const {AiProviderService}=require('../dist/ai/ai-provider.service');
const {PrismaClient}=require('@prisma/client');
test('real configured AI produces structured age-appropriate text and persists its provenance',{skip:process.env.DAVI_PLATFORM_AI_LIVE_TEST!=='1',timeout:150000},async()=>{
 const ai=new AiProviderService();assert.equal((await ai.health()).available,true);
 const result=await ai.structured('platform-mvp-smoke-v1','Create one safe Montessori color-sorting activity for ages 3–4. Use adult supervision and large materials without choking hazards. Do not claim educator approval.',{topic:'Sorting colors',studentData:'None supplied'},z.object({title:z.string().min(3),objectives:z.array(z.string().min(5)).min(1).max(3),activity:z.string().min(30),safety:z.string().min(15)}).strict(),{attempts:1,maxOutputTokens:2000,timeoutMs:120000});
 const db=new PrismaClient(),rollback=new Error('ROLLBACK_REAL_AI_SMOKE');
 try{await assert.rejects(db.$transaction(async tx=>{
  const user=await tx.user.create({data:{email:randomUUID()+'@fixture.invalid',firstName:'AI',lastName:'Smoke fixture',passwordHash:'not-a-login'}});
  const row=await tx.aiGeneration.create({data:{schoolId:null,userId:user.id,feature:'PLATFORM_VERIFICATION',model:result.model,provider:result.provider,promptVersion:result.promptVersion,generationStatus:'COMPLETED',input:{topic:'Sorting colors',syntheticFixture:true},output:result.output,inputTokens:result.inputTokens,outputTokens:result.outputTokens,durationMs:result.durationMs,finishedAt:new Date()}});
  const saved=await tx.aiGeneration.findUnique({where:{id:row.id}});assert.equal(saved.provider,result.provider);assert.deepEqual(saved.output,result.output);throw rollback;
 }),e=>e===rollback);console.log(JSON.stringify({provider:result.provider,model:result.model,durationMs:result.durationMs,structuredText:true,persistenceVerified:true,published:false}));}finally{await db.$disconnect();}
});
