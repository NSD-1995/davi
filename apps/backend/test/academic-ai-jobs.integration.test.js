const {test}=require('node:test');const assert=require('node:assert/strict');const {randomUUID}=require('node:crypto');
const {PrismaClient}=require('@prisma/client');const {WorkflowJobsService}=require('../dist/academic-workflow/workflow-jobs.service');
test('durable AI jobs persist, deduplicate, track processing, fail, retry and enforce owner isolation',{skip:process.env.DAVI_AI_DB_TEST!=='1',timeout:30000},async()=>{
  const db=new PrismaClient(),unique=randomUUID();let school,otherSchool,app;
  try{
    school=await db.school.create({data:{name:'AI queue fixture',slug:'ai-queue-'+unique}});
    const user=await db.user.create({data:{schoolId:school.id,email:unique+'@fixture.invalid',passwordHash:'fixture-not-a-login',firstName:'Test',lastName:'Queue',mustChangePassword:false}});
    const role=await db.role.create({data:{schoolId:school.id,code:'SCHOOL_ADMIN',name:'Queue fixture admin'}});await db.userRole.create({data:{schoolId:school.id,userId:user.id,roleId:role.id}});

    const plan=await db.subscriptionPlan.upsert({where:{code:'BASIC'},update:{},create:{code:'BASIC',name:'Core',features:['school','academic','ai_syllabus','ai_lesson_plans'],monthlyAmount:0,quarterlyAmount:0,yearlyAmount:0}});
    const enabledModules=['school','academic','ai_syllabus','ai_lesson_plans'];
    const subscription=await db.schoolSubscription.create({data:{schoolId:school.id,planId:plan.id,billingFrequency:'YEARLY',status:'ACTIVE',startDate:new Date('2019-01-01'),endDate:new Date('2099-12-31'),currentPeriodStart:new Date('2019-01-01'),currentPeriodEnd:new Date('2099-12-31'),priceSnapshot:{},enabledModules}});
    const actor={...user,roles:['school-admin'],enabledModules};let calls=0,fail=false,revision=0;
    const workflow={get:async()=>({status:'APPROVED',revision}),generateLesson:async()=>{calls++;const processing=await db.aiGeneration.findFirst({where:{schoolId:school.id,feature:'WORKFLOW_JOB',generationStatus:'PROCESSING'}});assert.ok(processing,'PROCESSING must be externally visible during generation');if(fail)throw new Error('Simulated unavailable local model');revision++;return {updated:true};}};
    // Keep the integration fixture from selecting any real tenant's pending queue entries.
    const client=new Proxy(db,{get(target,key){if(key==='aiGeneration')return new Proxy(target.aiGeneration,{get(model,method){if(method==='findFirst'||method==='updateMany')return q=>model[method]({...q,where:{schoolId:school.id,...q.where}});return model[method];}});return target[key];}});
    const jobs=new WorkflowJobsService(client,workflow,{configuration:{provider:'ollama',model:'mock-local'}});
    const [a,b]=await Promise.all([jobs.enqueue(actor,'program','LESSON',{},'session'),jobs.enqueue(actor,'program','LESSON',{},'session')]);assert.equal(a.id,b.id);assert.equal(a.status,'PENDING');
    await assert.rejects(jobs.get({...actor,schoolId:randomUUID()},a.id),/not found/);await assert.rejects(jobs.get({...actor,id:randomUUID()},a.id),/not found/);
    await jobs.tick();assert.equal((await jobs.get(actor,a.id)).status,'COMPLETED');assert.equal(calls,1);
    fail=true;const broken=await jobs.enqueue(actor,'program','LESSON',{},'session');await jobs.tick();assert.equal((await jobs.get(actor,broken.id)).status,'FAILED');
    fail=false;const retry=await jobs.retry(actor,broken.id);assert.notEqual(retry.id,broken.id);await jobs.tick();assert.equal((await jobs.get(actor,retry.id)).status,'COMPLETED');
    const queued=await jobs.enqueue(actor,'program','LESSON',{},'session');assert.equal((await jobs.cancel(actor,queued.id)).status,'FAILED');
    const stale=await jobs.enqueue(actor,'program','LESSON',{},'session');revision++;await jobs.tick();assert.match((await jobs.get(actor,stale.id)).error,/changed while queued/);
    const revoked=await jobs.enqueue(actor,'program','LESSON',{},'session');await db.role.update({where:{id:role.id},data:{isActive:false}});await jobs.tick();assert.match((await jobs.get(actor,revoked.id)).error,/permission was revoked/);await db.role.update({where:{id:role.id},data:{isActive:true}});

    const entitlementRevoked=await jobs.enqueue(actor,'program','LESSON',{},'session');
    await db.schoolSubscription.update({where:{id:subscription.id},data:{enabledModules:['school','academic']}});const beforeCalls=calls;await jobs.tick();assert.equal(calls,beforeCalls);assert.match((await db.aiGeneration.findUnique({where:{id:entitlementRevoked.id}})).error,/does not enable ai_lesson_plans/);
    await assert.rejects(jobs.get({...actor,enabledModules:['school','academic']},entitlementRevoked.id),/does not enable/);
    await db.schoolSubscription.update({where:{id:subscription.id},data:{enabledModules}});
    require('reflect-metadata');const {Module}=require('@nestjs/common'),{NestFactory}=require('@nestjs/core'),{JwtService}=require('@nestjs/jwt');
    const {WorkflowJobsController}=require('../dist/academic-workflow/workflow-jobs.controller'),{JwtAuthGuard}=require('../dist/auth/jwt-auth.guard'),{PermissionsGuard}=require('../dist/auth/permissions.guard'),{PrismaService}=require('../dist/prisma/prisma.service');
    const jwt=new JwtService({secret:'fixture-secret-not-production'});
    const denied=await db.user.create({data:{schoolId:school.id,email:'denied-'+unique+'@fixture.invalid',passwordHash:'fixture-not-a-login',firstName:'Denied',lastName:'Test',mustChangePassword:false}});
    otherSchool=await db.school.create({data:{name:'Other AI fixture',slug:'other-ai-'+unique}});const foreign=await db.user.create({data:{schoolId:otherSchool.id,email:'foreign-'+unique+'@fixture.invalid',passwordHash:'fixture-not-a-login',firstName:'Foreign',lastName:'Test',mustChangePassword:false}});
    await db.schoolSubscription.create({data:{schoolId:otherSchool.id,planId:plan.id,billingFrequency:'YEARLY',status:'ACTIVE',startDate:new Date('2019-01-01'),endDate:new Date('2099-12-31'),currentPeriodStart:new Date('2019-01-01'),currentPeriodEnd:new Date('2099-12-31'),priceSnapshot:{},enabledModules}});
    class FixtureModule{};Module({controllers:[WorkflowJobsController],providers:[{provide:WorkflowJobsService,useValue:{enqueue:jobs.enqueue.bind(jobs),get:jobs.get.bind(jobs)}},{provide:PrismaService,useValue:db},{provide:JwtService,useValue:jwt},JwtAuthGuard,PermissionsGuard]})(FixtureModule);
    app=await NestFactory.create(FixtureModule,{logger:false});await app.listen(0,'127.0.0.1');const base='http://127.0.0.1:'+app.getHttpServer().address().port+'/academic-ai-jobs';
    const request=(url,who,method='GET')=>fetch(base+url,{method,headers:{...(who?{Authorization:'Bearer '+jwt.sign({sub:who.id,sv:who.sessionVersion})}:{}),'Content-Type':'application/json'},...(method==='POST'?{body:'{}'}:{})});
    assert.equal((await request('/'+a.id)).status,401);assert.equal((await request('/'+a.id,foreign)).status,404);assert.equal((await request('/programs/program/sessions/session/lesson',denied,'POST')).status,403);
    const accepted=await request('/programs/program/sessions/session/lesson',user,'POST');assert.equal(accepted.status,201);assert.equal((await accepted.json()).status,'PENDING');
  }finally{if(app)await app.close();if(school){await db.aiGeneration.deleteMany({where:{schoolId:school.id}});await db.schoolSubscription.deleteMany({where:{schoolId:school.id}});await db.school.delete({where:{id:school.id}});}if(otherSchool){await db.schoolSubscription.deleteMany({where:{schoolId:otherSchool.id}});await db.school.delete({where:{id:otherSchool.id}})};await db.$disconnect();}
});
