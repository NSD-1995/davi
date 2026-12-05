const {UsersController}=require('../dist/users/users.controller');
const {UsersService}=require('../dist/users/users.service');
const {WorkflowController}=require('../dist/academic-workflow/workflow.controller');
const {WorkflowService}=require('../dist/academic-workflow/workflow.service');
const {WorkflowJobsService}=require('../dist/academic-workflow/workflow-jobs.service');
const {PlatformPeopleService,PlatformPeopleController}=require('../dist/platform/platform-people');
const {PlatformRoleController}=require('../dist/platform/platform-role.controller');
require('reflect-metadata');
const {test}=require('node:test'),assert=require('node:assert/strict'),{randomUUID}=require('node:crypto');
const {PrismaClient}=require('@prisma/client'),{Module}=require('@nestjs/common'),{NestFactory}=require('@nestjs/core'),{JwtService}=require('@nestjs/jwt');
const {PrismaService}=require('../dist/prisma/prisma.service'),{AuthService}=require('../dist/auth/auth.service'),{AuthController}=require('../dist/auth/auth.controller'),{JwtAuthGuard}=require('../dist/auth/jwt-auth.guard'),{RolesGuard}=require('../dist/auth/roles.guard'),{AuthRateGuard}=require('../dist/auth/auth-rate.guard'),{PermissionsGuard}=require('../dist/auth/permissions.guard');
const {SchoolsService}=require('../dist/schools/schools.service'),{SchoolsController}=require('../dist/schools/schools.controller'),{SchoolOnboardingService}=require('../dist/schools/school-onboarding.service');
const {PlatformService}=require('../dist/platform/platform.service'),{PlatformController}=require('../dist/platform/platform.controller'),{PlatformAccessController}=require('../dist/platform/platform-access.controller');
const {NotificationProcessingService}=require('../dist/notifications/notification-processing.service');

test('Platform MVP HTTP: authentication, school transactions, access lifecycle, tenant isolation, support and notification queue',{skip:process.env.DAVI_PLATFORM_DB_TEST!=='1',timeout:120000},async()=>{
 const db=new PrismaClient(),suffix=randomUUID().replaceAll('-',''),rollback=new Error('ROLLBACK_PLATFORM_FIXTURE');
 const input=name=>({name:'Platform fixture '+name,shortName:'mvp-'+name+'-'+suffix,programs:['MONTESSORI'],phone:'+919876543210',adminEmail:name+'-'+suffix+'@fixture.invalid',adminFirstName:'Fixture'});
 try{
  // A real failing transaction after school, administrator and subscription inserts.
  const broken=new Proxy(db,{get(target,key){if(key==='$transaction')return cb=>target.$transaction(tx=>cb(new Proxy(tx,{get(t,k){if(k==='notification')return {createMany:async()=>{throw Error('Injected outbox failure');}};return t[k];}})));const v=target[key];return typeof v==='function'?v.bind(target):v;}});
  await assert.rejects(new SchoolsService(broken,{}).create(input('rollback')),/Injected outbox failure/);
  assert.equal(await db.school.count({where:{slug:input('rollback').shortName}}),0);
  assert.equal(await db.user.count({where:{email:input('rollback').adminEmail}}),0);
  await assert.rejects(db.$transaction(async tx=>{
   const client=new Proxy(tx,{get:(t,k)=>k==='$transaction'?async cb=>Array.isArray(cb)?Promise.all(cb):cb(client):t[k]});
   const root=await tx.user.create({data:{email:suffix+'@fixture.invalid',passwordHash:await require('bcryptjs').hash('Fixture-password-123!',10),firstName:'Root',lastName:'Fixture',mustChangePassword:false}}),role=await tx.role.create({data:{code:'SUPER_ADMIN',name:'Fixture root'}});
   await tx.userRole.create({data:{userId:root.id,roleId:role.id}});
   const jwt=new JwtService({secret:'isolated-platform-test-only-secret'});
   const mediaStore=new Map();const experience=new (require('../dist/school-experience/school-experience.service').SchoolExperienceService)(client,{provider:()=>({name:'fixture',put:async(k,b)=>mediaStore.set(k,b),get:async k=>mediaStore.get(k),remove:async k=>mediaStore.delete(k)})},{scan:async()=>({clean:true})});
   class FixtureModule{};
   Module({controllers:[UsersController,WorkflowController,require('../dist/parents/parent-portal.controller').ParentPortalController,PlatformPeopleController,PlatformRoleController,AuthController,SchoolsController,PlatformController,PlatformAccessController],providers:[{provide:UsersService,useValue:new UsersService(client)},{provide:WorkflowService,useValue:new WorkflowService(client,{}, {})},{provide:require('../dist/parents/parents.service').ParentsService,useValue:new(require('../dist/parents/parents.service').ParentsService)(client)},{provide:require('../dist/school-experience/school-experience.service').SchoolExperienceService,useValue:experience},PlatformPeopleService,AuthService,SchoolsService,PlatformService,JwtAuthGuard,RolesGuard,PermissionsGuard,AuthRateGuard,{provide:PrismaService,useValue:client},{provide:JwtService,useValue:jwt},{provide:SchoolOnboardingService,useValue:{}}]})(FixtureModule);
   const app=await NestFactory.create(FixtureModule,{logger:false,abortOnError:false});app.setGlobalPrefix('api/v1');
   try{
    await app.listen(0,'127.0.0.1');const base=await app.getUrl()+'/api/v1';
    const request=async(path,token,method='GET',body)=>{const r=await fetch(base+path,{method,headers:{...(token?{Authorization:'Bearer '+token}:{}),'Content-Type':'application/json'},...(body===undefined?{}:{body:JSON.stringify(body)})});return {status:r.status,body:await r.json()};};
    assert.equal((await request('/auth/register',null,'POST',{roles:['super-admin']})).status,401);
    const rootLogin=await request('/auth/login',null,'POST',{email:root.email,password:'Fixture-password-123!',platform:true});assert.equal(rootLogin.status,201);const token=rootLogin.body.token;
    assert.equal((await request('/platform/audit?page=NaN',token)).status,400);assert.equal((await request('/schools?page=-1',token)).status,400);assert.equal((await request('/platform/ai-configuration',token)).status,200);assert.equal((await request('/platform/ai-configuration',token,'POST',{provider:'openai',model:'gpt-test',endpoint:'https://unapproved.invalid/v1',timeoutMs:10000})).status,400);const configured=await request('/platform/ai-configuration',token,'POST',{provider:'ollama',model:'qwen3.5:4b',endpoint:'http://localhost:11434',timeoutMs:120000});assert.equal(configured.status,201);assert.equal(JSON.stringify(configured.body).includes('API_KEY'),false);
    await tx.permission.upsert({where:{code:'STUDENT_VIEW'},update:{},create:{code:'STUDENT_VIEW',module:'STUDENT',action:'VIEW'}});
    const schoolA=await request('/schools',token,'POST',input('a'));assert.equal(schoolA.status,201,JSON.stringify(schoolA.body));const a=schoolA.body;
    const schoolB=await request('/schools',token,'POST',input('b'));assert.equal(schoolB.status,201);const b=schoolB.body;

    assert.equal(a.admin.schoolId,a.school.id);assert.equal(a.admin.mustChangePassword,true);
    assert.equal(a.loginPath,'/school/'+a.school.slug+'/login');assert.equal(new URL(a.loginUrl).pathname,a.loginPath);
    assert.equal(a.credentials.username,a.admin.email);assert.ok(a.credentials.temporaryPassword.length>=12);
    const savedAdministrator=await tx.user.findUnique({where:{id:a.admin.id},include:{roles:{include:{role:true}}}});
    assert.equal(savedAdministrator.schoolId,a.school.id);assert.equal(savedAdministrator.mustChangePassword,true);
    assert.notEqual(savedAdministrator.passwordHash,a.credentials.temporaryPassword);
    assert.equal(await require('bcryptjs').compare(a.credentials.temporaryPassword,savedAdministrator.passwordHash),true);
    assert.ok(savedAdministrator.roles.some(r=>r.schoolId===a.school.id&&r.role.schoolId===a.school.id&&r.role.code==='SCHOOL_ADMIN'&&r.role.isActive));
    assert.equal(a.admin.passwordHash,undefined);
    const canvas=require('@napi-rs/canvas').createCanvas(8,8);const picture=canvas.toBuffer('image/png');const logoBody=new FormData();logoBody.append('file',new Blob([picture],{type:'image/png'}),'fixture-logo.png');const logoResponse=await fetch(base+'/platform/schools/'+a.school.id+'/logo',{method:'POST',headers:{Authorization:'Bearer '+token},body:logoBody});assert.equal(logoResponse.status,201,await logoResponse.clone().text());const logo=await logoResponse.json();assert.equal((await tx.schoolSetting.findUnique({where:{schoolId:a.school.id}})).branding.logoId,logo.id);assert.equal(mediaStore.size,1);
    const overview=await request('/platform/overview',token);assert.equal(overview.status,200);assert.ok(overview.body.schools>=2);assert.equal(overview.body.receivables,undefined);
    const detail=await request('/platform/schools/'+a.school.id,token);assert.equal(detail.status,200);assert.equal(detail.body.readiness.status,'NEEDS_SETUP');assert.equal(detail.body.readiness.steps.find(s=>s.id==='administrator').complete,false);assert.equal(detail.body.users[0].passwordHash,undefined);
    const directory=await request('/schools?page=1&readiness=NEEDS_SETUP',token);assert.equal(directory.status,200);assert.ok(directory.body.items.some(s=>s.id===a.school.id&&s.readiness.nextStep));assert.equal(directory.body.items.find(s=>s.id===a.school.id).users,undefined);
    assert.equal((await request('/schools/'+a.school.id,token,'PATCH',{name:'Updated fixture school'})).status,200);
    assert.equal((await request('/schools',token,'POST',input('a'))).status,400);
    assert.equal((await request('/schools',token,'POST',{...input('invalid'),adminEmail:'invalid'})).status,400);
    assert.equal(await tx.schoolOnboarding.count({where:{schoolId:a.school.id}}),1);assert.equal(await tx.schoolSubscription.count({where:{schoolId:a.school.id}}),1);assert.equal(await tx.notification.count({where:{schoolId:a.school.id,eventType:'SCHOOL_WELCOME'}}),1);
    const login=await request('/auth/login',null,'POST',{username:a.admin.email,password:a.credentials.temporaryPassword,schoolSlug:a.school.slug});assert.equal(login.status,201);

    assert.equal(login.body.requiresPasswordChange,true);assert.equal(login.body.user.schoolId,a.school.id);assert.equal(login.body.user.passwordHash,undefined);
    assert.equal((await request('/schools/'+a.school.id+'/students',login.body.token)).status,403);
    assert.equal((await request('/auth/login',null,'POST',{username:a.admin.email,password:'Incorrect-password-123!',schoolSlug:a.school.slug})).status,401);
    assert.equal((await request('/auth/login',null,'POST',{username:a.admin.email,password:a.credentials.temporaryPassword,schoolSlug:b.school.slug})).status,401);
    assert.equal((await request('/auth/login',null,'POST',{username:a.admin.email,password:a.credentials.temporaryPassword,platform:true})).status,401);
    assert.equal((await request('/platform/overview',login.body.token)).status,403);
    const changed=await request('/auth/change-password',login.body.token,'POST',{currentPassword:a.credentials.temporaryPassword,newPassword:'School-password-123!'});assert.equal(changed.status,201,JSON.stringify(changed.body));const schoolToken=changed.body.token;

    assert.equal((await request('/auth/me',login.body.token)).status,401);
    const activatedAdmin=await request('/auth/me',schoolToken);assert.equal(activatedAdmin.status,200);assert.equal(activatedAdmin.body.user.schoolId,a.school.id);assert.equal(activatedAdmin.body.user.mustChangePassword,false);assert.ok(activatedAdmin.body.roles.some(r=>r.code==='SCHOOL_ADMIN'));
    assert.equal((await request('/schools/'+a.school.id+'/students',schoolToken)).status,200);
    const repeatLogin=await request('/auth/login',null,'POST',{username:a.admin.email,password:'School-password-123!',schoolSlug:a.school.slug});assert.equal(repeatLogin.status,201);assert.equal(repeatLogin.body.requiresPasswordChange,false);
    assert.equal((await request('/auth/login',null,'POST',{username:a.admin.email,password:a.credentials.temporaryPassword,schoolSlug:a.school.slug})).status,401);
    assert.equal((await request('/platform/overview',schoolToken)).status,403);
    assert.equal((await request('/platform/schools/'+a.school.id+'/logo',schoolToken,'POST',{})).status,403);

    const isolatedVictim=await tx.user.create({data:{schoolId:a.school.id,email:'isolation-'+suffix+'@fixture.invalid',passwordHash:'not-a-login',firstName:'Disposable isolation',lastName:'Fixture',mustChangePassword:false}});
    assert.equal((await request('/users/'+isolatedVictim.id,schoolToken,'PATCH',{school:{connect:{id:b.school.id}}})).status,400,'Nested relation payload must not move a user across schools');
    assert.equal((await tx.user.findUnique({where:{id:isolatedVictim.id}})).schoolId,a.school.id);
    for(const payload of [{school:{disconnect:true}},{roles:{create:{roleId:role.id}}},{sessionVersion:0},{id:root.id}]) assert.equal((await request('/users/'+isolatedVictim.id,schoolToken,'PATCH',payload)).status,400);
    assert.equal((await request('/users/'+b.admin.id,schoolToken)).status,403);
    assert.equal((await request('/users/'+b.admin.id,schoolToken,'PATCH',{firstName:'Forbidden'})).status,403);
    assert.equal((await request('/users/'+isolatedVictim.id,schoolToken,'PATCH',{firstName:'Allowed profile'})).status,200);
    const victimVersion=(await tx.user.findUnique({where:{id:isolatedVictim.id}})).sessionVersion;
    for(const status of ['SUSPENDED','ACTIVE']) assert.equal((await request('/users/'+isolatedVictim.id,schoolToken,'PATCH',{status})).status,200);
    assert.equal((await tx.user.findUnique({where:{id:isolatedVictim.id}})).sessionVersion,victimVersion+2);
    const guardian=await tx.user.create({data:{email:'guardian-'+suffix+'@fixture.invalid',firstName:'Guardian',lastName:'Fixture',passwordHash:'not-a-login',mustChangePassword:false,parent:{create:{}}},include:{parent:true}}),parentRole=await tx.role.create({data:{code:'PARENT',name:'Parent fixture'}});await tx.userRole.create({data:{userId:guardian.id,roleId:parentRole.id}});const child=await tx.user.create({data:{email:'child-'+suffix+'@fixture.invalid',firstName:'Child',lastName:'Fixture',passwordHash:'not-a-login',student:{create:{studentCode:'MVP_'+suffix}}},include:{student:true}});await tx.studentParent.create({data:{studentId:child.student.id,parentId:guardian.parent.id}});
    const enrollments=[];for(const entry of [a,b]){await tx.parentSchoolMembership.create({data:{schoolId:entry.school.id,parentId:guardian.parent.id,parentCode:'PAR_'+suffix}});const year=await tx.academicYear.create({data:{schoolId:entry.school.id,name:'Guardian fixture',startDate:new Date('2026-01-01'),endDate:new Date('2026-12-31')}}),klass=await tx.schoolClass.create({data:{schoolId:entry.school.id,academicYearId:year.id,name:'Guardian class',academicGroup:'MONTESSORI'}});enrollments.push(await tx.studentEnrollment.create({data:{schoolId:entry.school.id,studentId:child.student.id,academicYearId:year.id,classId:klass.id,admissionNumber:suffix}}));}

    const peopleBefore=await new PlatformPeopleService(client).overview({id:root.id});
    assert.equal(peopleBefore.accounts,await tx.user.count());assert.equal(peopleBefore.counts.parents,await tx.parent.count());
    assert.equal(peopleBefore.growth.reduce((n,r)=>n+r.registrations,0),peopleBefore.accounts);
    const parents=await request('/platform/people/parents?schoolId='+a.school.id,token);assert.equal(parents.status,200,JSON.stringify(parents.body));assert.equal(parents.body.items.filter(r=>r.id===guardian.id).length,1);assert.equal(parents.body.items.find(r=>r.id===guardian.id).email,'\u2022\u2022\u2022\u2022');
    const contact=await request('/platform/people/parents/'+guardian.id+'/contacts',token);assert.equal(contact.status,200);assert.equal(contact.body.items[0].email,guardian.email);
    assert.equal(await tx.auditLog.count({where:{actorId:root.id,entityId:guardian.id,action:'PLATFORM_PEOPLE_CONTACT_ACCESS'}}),1);
    const students=await request('/platform/people/students?schoolId='+a.school.id,token);assert.equal(students.status,200);const student=students.body.items.find(r=>r.id===child.id);assert.ok(student);assert.equal(student.email,undefined);assert.equal(student.student.enrollments.length,1);assert.equal(student.student.enrollments[0].school.id,a.school.id);assert.equal(student.student.birthDate,undefined);
    assert.equal((await request('/platform/people/students/'+child.id+'/contacts',token)).status,403);
    assert.equal((await request('/platform/people/parents?export=true',token)).status,400);
    assert.equal((await request('/platform/people/parents',schoolToken)).status,403);
    assert.equal((await request('/platform/people/teachers',token)).status,200);assert.equal((await request('/platform/people/staff',token)).status,200);assert.equal((await request('/platform/people/administrators',token)).status,200);

    const beforeSettingsSubscriptions=await tx.schoolSubscription.findMany({where:{schoolId:{in:[a.school.id,b.school.id]}},orderBy:{id:'asc'}});
    const settingsItems=[{key:'platform_profile',value:{name:'DAVI rollback fixture',supportEmail:'support@fixture.invalid'}},{key:'subscription_defaults',value:{type:'TRIAL',trialDays:17,graceDays:5,reminderDays:[7,1]}},{key:'educational_programs',value:{disabledCodes:['PRIMARY']}}];
    assert.equal((await request('/platform/settings',null)).status,401);assert.equal((await request('/platform/settings',schoolToken)).status,403);
    const savedSettings=await request('/platform/settings',token,'POST',{items:settingsItems});assert.equal(savedSettings.status,201);for(const item of settingsItems)assert.deepEqual(savedSettings.body.find(row=>row.key===item.key).value,item.value);
    for(const invalid of [[{key:'constructor',value:{}}],[{key:'__proto__',value:{}}],[{key:'unknown',value:{}}],[{key:'platform_profile',value:{name:'DAVI',supportEmail:'invalid'}}],[{key:'platform_profile',value:{name:'DAVI',supportEmail:'',apiKey:'rejected'}}],[{key:'subscription_defaults',value:{type:'TRIAL',trialDays:0,graceDays:0,reminderDays:[]}}],[{key:'educational_programs',value:{disabledCodes:['UNKNOWN']}}]])assert.equal((await request('/platform/settings',token,'POST',{items:invalid})).status,400);
    assert.equal((await request('/platform/settings',token,'POST',{items:[{key:'platform_profile',value:{name:'Should not persist',supportEmail:''}},{key:'unknown',value:{}}]})).status,400);
    const afterInvalid=await request('/platform/settings',token);assert.equal(afterInvalid.body.find(row=>row.key==='platform_profile').value.name,'DAVI rollback fixture');
    await tx.platformSetting.create({data:{key:'private-verification-'+suffix,value:{apiKey:'fixture-not-for-public-settings'}}});assert.equal(JSON.stringify((await request('/platform/settings',token)).body).includes('fixture-not-for-public-settings'),false);
    assert.deepEqual(await tx.schoolSubscription.findMany({where:{schoolId:{in:[a.school.id,b.school.id]}},orderBy:{id:'asc'}}),beforeSettingsSubscriptions);
    assert.ok(await tx.auditLog.count({where:{actorId:root.id,action:'PLATFORM_SETTINGS_UPDATED'}})>0);
    const defaultsSchool=await request('/schools',token,'POST',input('settings-defaults'));assert.equal(defaultsSchool.status,201);const defaultsSubscription=await tx.schoolSubscription.findFirst({where:{schoolId:defaultsSchool.body.school.id}});assert.equal((defaultsSubscription.endDate-defaultsSubscription.startDate)/86400000+1,17);assert.equal(defaultsSubscription.graceDays,5);
    assert.equal((await request('/schools',token,'POST',{...input('disabled-program'),programs:['PRIMARY']})).status,400);
    const healthResponse=await request('/platform/health',token);assert.equal(healthResponse.status,200);assert.equal(healthResponse.body.database,'available');assert.equal(healthResponse.body.backend,'available');assert.equal('apiKey' in healthResponse.body,false);
    const readRole=await tx.role.findFirst({where:{schoolId:null,code:'READ_ONLY_ADMIN'}});assert.ok(readRole);
    const reader=await tx.user.create({data:{email:'reader-'+suffix+'@fixture.invalid',firstName:'Reader',lastName:'Fixture',passwordHash:await require('bcryptjs').hash('Reader-password-123!',10),mustChangePassword:false,roles:{create:{roleId:readRole.id}}}});
    const readerLogin=await request('/auth/login',null,'POST',{email:reader.email,password:'Reader-password-123!',platform:true});assert.equal(readerLogin.status,201);const readerToken=readerLogin.body.token;
    assert.equal((await request('/platform/people/overview',readerToken)).status,200);assert.equal((await request('/platform/people/parents/'+guardian.id+'/contacts',readerToken)).status,403);
    assert.equal((await request('/platform/settings',readerToken,'POST',{items:[]})).status,403);
    assert.equal((await request('/platform/users/'+root.id+'/role',readerToken,'POST',{role:'SUPER_ADMIN'})).status,403);
    assert.equal((await request('/platform/users/'+root.id+'/role',token,'POST',{role:'READ_ONLY_ADMIN'})).status,409);
    assert.equal((await request('/platform/users/'+reader.id+'/role',token,'POST',{role:'SUPPORT_ADMIN'})).status,201);

    assert.equal((await request('/auth/me',readerToken)).status,401);
    assert.equal(await tx.auditLog.count({where:{actorId:root.id,entityId:reader.id,action:'PLATFORM_ROLE_CHANGED'}}),1);
    const supportToken=jwt.sign({sub:reader.id,sv:1});
    assert.equal((await request('/platform/people/parents/'+guardian.id+'/contacts',supportToken)).status,200);
    const supportRole=await tx.role.findFirst({where:{schoolId:null,code:'SUPPORT_ADMIN'}});
    await tx.rolePermission.deleteMany({where:{roleId:supportRole.id,permission:{code:'platform.people.contacts'}}});
    assert.equal((await request('/platform/people/parents/'+guardian.id+'/contacts',supportToken)).status,403);
    assert.equal((await request('/platform/health',token)).status,200);assert.equal((await request('/platform/settings',token)).status,200);

    const parentToken=jwt.sign({sub:guardian.id,sv:0});assert.equal((await request('/parent/enrollments/'+enrollments[0].id+'/dashboard',parentToken)).status,200);const parentSubscription=await tx.schoolSubscription.findFirst({where:{schoolId:a.school.id}});await tx.schoolSubscription.update({where:{id:parentSubscription.id},data:{startDate:new Date('2019-01-01'),endDate:new Date('2020-01-01'),graceDays:0}});assert.equal((await request('/parent/enrollments/'+enrollments[0].id+'/dashboard',parentToken)).status,403);assert.equal((await request('/parent/enrollments/'+enrollments[1].id+'/dashboard',parentToken)).status,200);await tx.schoolSubscription.update({where:{id:parentSubscription.id},data:{startDate:parentSubscription.startDate,endDate:parentSubscription.endDate,graceDays:parentSubscription.graceDays,enabledModules:['school','students']}});assert.equal((await request('/parent/enrollments/'+enrollments[0].id+'/dashboard',parentToken)).status,403);await tx.schoolSubscription.update({where:{id:parentSubscription.id},data:{enabledModules:parentSubscription.enabledModules}});
    const status=await request('/platform-access',schoolToken);assert.equal(status.status,200);assert.equal(status.body.subscription.status,'TRIAL');
    assert.ok(Array.isArray((await request('/schools?page=1',token)).body.items));assert.ok(Array.isArray((await request('/platform/subscriptions?page=1',token)).body.items));assert.ok(Array.isArray((await request('/platform/support?page=1',token)).body.items));
    const listing=await request('/schools',token);assert.equal(listing.status,200);assert.equal(JSON.stringify(listing.body).includes('passwordHash'),false);
    assert.equal((await request('/schools/'+b.school.id+'/students',schoolToken)).status,403);
    const subscription=await tx.schoolSubscription.findFirst({where:{schoolId:a.school.id}});
    assert.equal((await request('/auth/me',schoolToken)).body.permissions.includes('STUDENT_VIEW'),true);

    const subscriptionPath='/platform/subscriptions/'+subscription.id;
    assert.equal((await request(subscriptionPath,schoolToken,'POST',{action:'CANCEL',reason:'Unauthorized'})).status,403);
    assert.equal((await request(subscriptionPath,supportToken,'POST',{action:'CANCEL',reason:'Unauthorized'})).status,403);
    assert.equal((await request(subscriptionPath,token,'POST',{action:'UNKNOWN',reason:'Invalid'})).status,400);
    assert.equal((await request(subscriptionPath,token,'POST',{action:'SUSPEND',reason:' '})).status,400);
    assert.equal((await request(subscriptionPath,token,'POST',{action:'ENTITLEMENTS',enabledModules:['unsupported'],reason:'Invalid module'})).status,400);
    assert.equal((await request(subscriptionPath,token,'POST',{action:'EXTEND',endDate:'2026-02-30',reason:'Invalid date'})).status,400);
    assert.equal((await request(subscriptionPath,token,'POST',{action:'EXTEND',endDate:new Date(subscription.endDate).toISOString().slice(0,10),reason:'Not an extension'})).status,400);

    const originalEnabled=subscription.enabledModules;
    const assertQueuedEntitlement=async(expected)=>{
     const job=await tx.aiGeneration.create({data:{schoolId:a.school.id,userId:a.admin.id,feature:'WORKFLOW_JOB',model:'fixture-no-provider',promptVersion:'1',input:{action:'LESSON',programId:'fixture',sessionId:'fixture',revision:1},output:{},generationStatus:'PENDING'}});
     const isolatedQueueClient=new Proxy(client,{get(t,k){if(k!=='aiGeneration')return t[k];return new Proxy(t.aiGeneration,{get(m,method){if(['findFirst','updateMany'].includes(method))return q=>m[method]({...q,where:{...q.where,schoolId:a.school.id,id:job.id}});return m[method];}});}});
     let generated=0;const worker=new WorkflowJobsService(isolatedQueueClient,{get:async()=>({revision:1}),generateLesson:async()=>{generated++;return {done:true};}},{});
     await worker.tick();const saved=await tx.aiGeneration.findUnique({where:{id:job.id}});assert.equal(saved.generationStatus,'FAILED');assert.match(saved.error,expected);assert.equal(generated,0);
    };
    await tx.schoolSubscription.update({where:{id:subscription.id},data:{enabledModules:['school','academic']}});
    const deniedAnalysis=await request('/academic-programs/not-an-existing-program/analyze',schoolToken,'POST',{});assert.equal(deniedAnalysis.status,403);assert.match(deniedAnalysis.body.message,/does not enable ai_syllabus/);
    await assertQueuedEntitlement(/does not enable ai_lesson_plans/);
    await tx.schoolSubscription.update({where:{id:subscription.id},data:{enabledModules:originalEnabled}});

    const suspendSubscription=await request(subscriptionPath,token,'POST',{action:'SUSPEND',reason:'Fixture subscription suspension'});assert.equal(suspendSubscription.status,201);assert.equal(suspendSubscription.body.effectiveStatus,'SUSPENDED');
    assert.equal((await request('/schools/'+a.school.id+'/students',schoolToken)).status,403);
    assert.equal((await request('/platform-access',schoolToken)).body.subscription.status,'SUSPENDED');
    assert.equal((await tx.school.findUnique({where:{id:a.school.id}})).status,'ACTIVE');
    const restoreSubscription=await request(subscriptionPath,token,'POST',{action:'RESTORE',reason:'Fixture subscription restoration'});assert.equal(restoreSubscription.status,201);assert.equal(restoreSubscription.body.effectiveStatus,'ACTIVE');
    assert.equal((await request('/schools/'+a.school.id+'/students',schoolToken)).status,200);
    const disable=await request('/platform/subscriptions/'+subscription.id,token,'POST',{action:'ENTITLEMENTS',enabledModules:[],reason:'Fixture module disable'});assert.equal(disable.status,201);
    assert.equal((await request('/schools/'+a.school.id+'/students',schoolToken)).status,403);
    assert.equal((await request('/auth/me',schoolToken)).body.permissions.includes('STUDENT_VIEW'),false);

    const reenable=await request(subscriptionPath,token,'POST',{action:'ENTITLEMENTS',enabledModules:originalEnabled,reason:'Fixture entitlement restore'});assert.equal(reenable.status,201);assert.deepEqual(reenable.body.enabledModules,originalEnabled);
    assert.equal((await request('/auth/me',schoolToken)).body.permissions.includes('STUDENT_VIEW'),true);
    const utcToday=new Date();utcToday.setUTCHours(0,0,0,0);const yesterday=new Date(utcToday.getTime()-86400000);
    await tx.schoolSubscription.update({where:{id:subscription.id},data:{startDate:new Date('2019-01-01'),endDate:yesterday,currentPeriodEnd:yesterday,graceDays:2}});
    assert.equal((await request('/platform-access',schoolToken)).body.subscription.status,'GRACE_PERIOD');
    assert.equal((await request('/schools/'+a.school.id+'/students',schoolToken)).status,200);
    await tx.schoolSubscription.update({where:{id:subscription.id},data:{graceDays:0}});
    assert.equal((await request('/platform-access',schoolToken)).body.subscription.status,'EXPIRED');
    await assertQueuedEntitlement(/Subscription expired or inactive/);
    const expiredAccess=await request('/schools/'+a.school.id+'/students',schoolToken);assert.equal(expiredAccess.status,403);assert.match(expiredAccess.body.message,/Subscription expired or inactive/);
    const otherSchoolStatus=await tx.school.findUnique({where:{id:b.school.id}});assert.equal(otherSchoolStatus.status,'ACTIVE');

    assert.equal((await request('/schools/'+a.school.id+'/students',schoolToken)).status,403);
    assert.equal((await request('/platform-access',schoolToken)).status,200);
    const support=await request('/platform-access/support',schoolToken,'POST',{subject:'Access request '+suffix,message:'Please renew access.'});assert.equal(support.status,201);
    const answer=await request('/platform/support/'+support.body.id,token,'POST',{reply:'Renewal is being reviewed.',status:'IN_PROGRESS'});assert.equal(answer.status,201);
    const ownTickets=await request('/platform-access/support',schoolToken);assert.equal(ownTickets.body.length,1);assert.equal(ownTickets.body[0].messages.length,2);
    await request('/platform/support/'+support.body.id,token,'POST',{reply:'Private staff note',internal:true});
    const publicTickets=await request('/platform-access/support',schoolToken);assert.equal(publicTickets.body[0].messages.length,2);

    const alternatePlanCode=subscription.planId===(await tx.subscriptionPlan.findUnique({where:{code:'PREMIUM'}}))?.id?'AI_PLUS':'PREMIUM';
    const newPlan=await tx.subscriptionPlan.upsert({where:{code:alternatePlanCode},update:{isActive:true},create:{code:alternatePlanCode,name:'Fixture premium',features:['school','students'],monthlyAmount:0,quarterlyAmount:0,yearlyAmount:0}});

    const readonlySettingsUser=await tx.user.create({data:{email:'settings-reader-'+suffix+'@fixture.invalid',passwordHash:'not-a-login',firstName:'Read only',lastName:'Fixture',mustChangePassword:false,roles:{create:{roleId:readRole.id}}}}),readonlySettingsToken=jwt.sign({sub:readonlySettingsUser.id,sv:0});
    assert.equal((await request('/platform/settings',readonlySettingsToken)).status,200);assert.equal((await request('/platform/settings',readonlySettingsToken,'POST',{items:settingsItems})).status,403);
    assert.equal((await request('/platform/settings',supportToken,'POST',{items:settingsItems})).status,403);assert.equal((await request('/platform/support?page=0',token)).status,400);assert.equal((await request('/platform/support?page=1&status=INVALID',token)).status,400);assert.equal((await request('/platform/support?page=1&priority=INVALID',token)).status,400);
    const supportQueue=await request('/platform/support?page=1&search='+suffix,supportToken);assert.equal(supportQueue.status,200);assert.ok(supportQueue.body.items.some(t=>t.id===support.body.id));
    assert.equal((await request('/platform/support/'+support.body.id,readonlySettingsToken,'POST',{priority:'HIGH'})).status,403);assert.equal((await request('/platform/support/'+support.body.id,schoolToken,'POST',{priority:'HIGH'})).status,403);
    const supportUpdate=await request('/platform/support/'+support.body.id,supportToken,'POST',{priority:'HIGH',status:'WAITING_ON_SCHOOL',reply:'We are checking your renewal.'});assert.equal(supportUpdate.status,201);assert.equal(supportUpdate.body.priority,'HIGH');assert.equal(supportUpdate.body.status,'WAITING_ON_SCHOOL');
    const filteredQueue=await request('/platform/support?page=1&search='+suffix+'&status=WAITING_ON_SCHOOL&priority=HIGH&category=GENERAL',token);assert.ok(filteredQueue.body.items.some(t=>t.id===support.body.id));
    for(const body of [{reply:'Response',internal:'false'},{reply:{text:'Response'}},{status:'INVALID'},{priority:'INVALID'},{reply:' '}])assert.equal((await request('/platform/support/'+support.body.id,token,'POST',body)).status,400);
    const privateView=await request('/platform-access/support',schoolToken);assert.equal(JSON.stringify(privateView.body).includes('Private staff note'),false);assert.equal(privateView.body.find(t=>t.id===support.body.id).messages.some(m=>m.body==='We are checking your renewal.'),true);
    await tx.user.update({where:{id:b.admin.id},data:{mustChangePassword:false}});const schoolBSupportToken=jwt.sign({sub:b.admin.id,sv:0});
    assert.equal((await request('/platform-access/support',schoolBSupportToken)).body.some(t=>t.id===support.body.id),false);assert.equal((await request('/platform-access/support/'+support.body.id+'/replies',schoolBSupportToken,'POST',{message:'Foreign access'})).status,403);
    assert.equal((await request('/platform-access/support',schoolToken,'POST',{subject:'Invalid',message:{text:'Not plain text'}})).status,400);
    assert.equal((await request('/platform-access/support/'+support.body.id+'/replies',schoolToken,'POST',{message:{text:'Invalid'}})).status,400);
    const closed=await request('/platform/support/'+support.body.id,supportToken,'POST',{status:'CLOSED',resolutionNotes:'Fixture public resolution'});assert.equal(closed.status,201);assert.ok(closed.body.resolvedAt);
    const reopened=await request('/platform-access/support/'+support.body.id+'/replies',schoolToken,'POST',{message:'Additional detail from school.'});assert.equal(reopened.status,201);assert.equal(reopened.body.status,'OPEN');assert.equal(reopened.body.resolvedAt,null);assert.equal(await tx.auditLog.count({where:{entityId:support.body.id,action:'SUPPORT_SCHOOL_REPLY'}}),1);
    assert.equal(JSON.stringify((await request('/platform-access/support',schoolToken)).body).includes('Private staff note'),false);
    const renewed=await request('/platform/subscriptions',token,'POST',{schoolId:a.school.id,planId:newPlan.id,billingFrequency:'MONTHLY',startDate:new Date().toISOString().slice(0,10),enabledModules:['students','school'],replace:true,reason:'Renew fixture'});assert.equal(renewed.status,201,JSON.stringify(renewed.body));assert.equal(renewed.body.effectiveStatus,'ACTIVE');

    assert.equal(renewed.body.planId,newPlan.id);assert.notEqual(renewed.body.planId,subscription.planId);
    assert.equal((await tx.schoolSubscription.findUnique({where:{id:subscription.id}})).status,'CANCELLED');
    assert.equal((await request('/schools/'+a.school.id+'/students',schoolToken)).status,200);
    assert.ok(await tx.auditLog.count({where:{schoolId:a.school.id,action:'SUBSCRIPTION_ENTITLEMENTS'}})>=2);
    const entitlementAudit=await tx.auditLog.findFirst({where:{schoolId:a.school.id,action:'SUBSCRIPTION_ENTITLEMENTS',metadata:{path:['reason'],equals:'Fixture module disable'}}});assert.equal(entitlementAudit.actorId,root.id);assert.deepEqual(entitlementAudit.metadata.next.enabledModules,[]);assert.deepEqual(entitlementAudit.metadata.previous.enabledModules,originalEnabled);
    assert.equal(await tx.auditLog.count({where:{schoolId:a.school.id,action:'SUBSCRIPTION_SUSPEND'}}),1);
    assert.equal(await tx.auditLog.count({where:{schoolId:a.school.id,action:'SUBSCRIPTION_RESTORE'}}),1);
    for(const frequency of ['QUARTERLY','YEARLY']){const changed=await request('/platform/subscriptions',token,'POST',{schoolId:a.school.id,planId:subscription.planId,billingFrequency:frequency,startDate:new Date().toISOString().slice(0,10),enabledModules:['students','school'],replace:true,reason:'Fixture validity change'});assert.equal(changed.status,201);assert.equal(changed.body.billingFrequency,frequency);}
    const current=await tx.schoolSubscription.findFirst({where:{schoolId:a.school.id,status:'ACTIVE'}});const extended=await request('/platform/subscriptions/'+current.id,token,'POST',{action:'EXTEND',endDate:'2099-12-31',reason:'Fixture extension'});assert.equal(extended.status,201);assert.equal(new Date(extended.body.endDate).toISOString().slice(0,10),'2099-12-31');assert.equal(new Date((await tx.schoolSubscription.findUnique({where:{id:current.id}})).currentPeriodEnd).toISOString().slice(0,10),'2099-12-31');
    const scheduled=await request('/platform/subscriptions',token,'POST',{schoolId:a.school.id,planId:subscription.planId,billingFrequency:'YEARLY',startDate:'2100-01-01',enabledModules:['school','students'],replace:true,reason:'Schedule future renewal'});assert.equal(scheduled.status,201);assert.equal(scheduled.body.effectiveStatus,'SCHEDULED');assert.equal((await request('/schools/'+a.school.id+'/students',schoolToken)).status,200);assert.equal((await request('/platform/subscriptions/'+scheduled.body.id,token,'POST',{action:'CANCEL',reason:'Cancel future renewal'})).status,201);assert.equal((await request('/schools/'+a.school.id+'/students',schoolToken)).status,200);

    const cancelCurrent=await request('/platform/subscriptions/'+current.id,token,'POST',{action:'CANCEL',reason:'Fixture cancellation check'});assert.equal(cancelCurrent.status,201);assert.equal(cancelCurrent.body.effectiveStatus,'CANCELLED');
    assert.equal((await request('/schools/'+a.school.id+'/students',schoolToken)).status,403);
    assert.equal((await request('/platform/subscriptions/'+current.id,token,'POST',{action:'RESTORE',reason:'Cannot restore cancelled'})).status,409);
    const replacementSubscription=await request('/platform/subscriptions',token,'POST',{schoolId:a.school.id,planId:newPlan.id,billingFrequency:'CUSTOM',startDate:new Date().toISOString().slice(0,10),endDate:'2099-12-31',enabledModules:['school','students'],replace:true,reason:'Fixture access reassignment'});assert.equal(replacementSubscription.status,201);assert.equal(replacementSubscription.body.effectiveStatus,'ACTIVE');
    assert.equal((await request('/schools/'+a.school.id+'/students',schoolToken)).status,200);
    assert.equal((await request('/platform/notifications/configuration',token,'POST',{enabledChannels:['IN_APP'],retryLimit:3,senderName:'DAVI Fixture',senderEmail:''})).status,201);assert.equal((await request('/platform/notifications/configuration',token)).body.retryLimit,3);
    const template=await request('/platform/notifications/templates',token,'POST',{code:'MVP_'+suffix,category:'TEST',subject:'Hello {{schoolName}}',body:'Welcome {{adminName}}',isActive:true});assert.equal(template.status,201);
    assert.equal((await request('/platform/notifications/templates/'+template.body.id+'/test',token,'POST',{schoolId:a.school.id,channel:'IN_APP'})).status,201);
    const resolved=await request('/platform/support/'+support.body.id,token,'POST',{status:'RESOLVED'});assert.equal(resolved.status,201);assert.ok(resolved.body.resolvedAt);
    const dispatch={title:'Maintenance',message:'Fixture announcement',schoolIds:[a.school.id],channels:['IN_APP'],requestKey:randomUUID()};
    assert.equal((await request('/platform/notifications/announcements',token,'POST',dispatch)).body.queued,1);assert.equal((await request('/platform/notifications/announcements',token,'POST',dispatch)).body.queued,0);
    assert.equal(await tx.notification.count({where:{schoolId:b.school.id,eventType:'PLATFORM_ANNOUNCEMENT'}}),0);
    const ids=[a.school.id,b.school.id];const workerClient=new Proxy(client,{get(t,k){if(k==='notificationDeliveryAttempt')return new Proxy(t.notificationDeliveryAttempt,{get(n,m){if(m==='updateMany')return q=>n[m]({...q,where:{...q.where,notification:{schoolId:{in:ids}}}});const v=n[m];return typeof v==='function'?v.bind(n):v;}});if(k!=='notification')return t[k];return new Proxy(t.notification,{get(n,m){if(['findMany','updateMany'].includes(m))return q=>n[m]({...q,where:{...q.where,schoolId:{in:ids}}});const v=n[m];return typeof v==='function'?v.bind(n):v;}});}});
    await new NotificationProcessingService(workerClient).process();assert.equal(await tx.notification.count({where:{schoolId:{in:ids},channel:'IN_APP',status:'PENDING'}}),0);


    const inApp=await tx.notification.findFirst({where:{schoolId:a.school.id,recipientId:a.admin.id,eventType:'PLATFORM_ANNOUNCEMENT',channel:'IN_APP'}});assert.equal(inApp.status,'SENT');
    const notifications=new(require('../dist/notifications/notifications.service').NotificationsService)(client);
    assert.ok((await notifications.list(a.school.id,a.admin.id)).some(n=>n.id===inApp.id));assert.equal((await notifications.list(b.school.id,b.admin.id)).some(n=>n.id===inApp.id),false);
    assert.ok((await notifications.markRead(a.school.id,inApp.id,a.admin.id)).readAt);await assert.rejects(notifications.markRead(a.school.id,inApp.id,b.admin.id),/not found/);await assert.rejects(notifications.markRead(b.school.id,inApp.id,b.admin.id),/not found/);
    const previousEmailEndpoint=process.env.NOTIFICATION_EMAIL_ENDPOINT,previousEmailToken=process.env.NOTIFICATION_EMAIL_TOKEN;let adapterMode='fail';const adapterRequests=[];
    const adapter=require('node:http').createServer(async(req,res)=>{let body='';for await(const chunk of req)body+=chunk;adapterRequests.push({key:req.headers['idempotency-key'],body:JSON.parse(body)});res.writeHead(adapterMode==='fail'?503:200,{'Content-Type':'application/json'});res.end(JSON.stringify(adapterMode==='fail'?{error:'controlled failure'}:{id:'controlled-acceptance'}));});
    try{
     await new Promise(resolve=>adapter.listen(0,'127.0.0.1',resolve));delete process.env.NOTIFICATION_EMAIL_TOKEN;process.env.NOTIFICATION_EMAIL_ENDPOINT='http://127.0.0.1:'+adapter.address().port;
     const email=await tx.notification.create({data:{schoolId:a.school.id,recipientId:a.admin.id,channel:'EMAIL',title:'Disposable adapter fixture',message:'No real email is sent.'}});
     const due=()=>tx.notification.update({where:{id:email.id},data:{nextAttemptAt:new Date(Date.now()-1000)}});
     await new NotificationProcessingService(workerClient).process();let delivery=await tx.notification.findUnique({where:{id:email.id}});assert.equal(delivery.status,'PENDING');assert.equal(delivery.attempts,1);assert.ok(delivery.nextAttemptAt.getTime()>=Date.now()+119000);assert.equal(delivery.sentAt,null);
     const firstRequestCount=adapterRequests.length;await new NotificationProcessingService(workerClient).process();assert.equal(adapterRequests.length,firstRequestCount,'Not-due retries must wait');
     await due();await new NotificationProcessingService(workerClient).process();delivery=await tx.notification.findUnique({where:{id:email.id}});assert.equal(delivery.attempts,2);assert.equal(delivery.status,'PENDING');assert.ok(delivery.nextAttemptAt.getTime()>=Date.now()+239000);
     await due();await new NotificationProcessingService(workerClient).process();delivery=await tx.notification.findUnique({where:{id:email.id}});assert.equal(delivery.attempts,3);assert.equal(delivery.status,'FAILED');
     assert.equal((await request('/platform/notifications/'+email.id+'/retry',schoolToken,'POST')).status,403);assert.equal((await request('/platform/notifications/'+email.id+'/retry',supportToken,'POST')).status,403);
     assert.equal((await request('/platform/notifications/'+email.id+'/retry',token,'POST')).status,201);assert.equal((await tx.notification.findUnique({where:{id:email.id}})).attempts,3);
     adapterMode='accept';await new NotificationProcessingService(workerClient).process();delivery=await tx.notification.findUnique({where:{id:email.id}});assert.equal(delivery.status,'SENT');assert.equal(delivery.attempts,4);assert.ok(delivery.sentAt);assert.equal(delivery.deliveredAt,null);assert.equal(delivery.providerMessageId,'controlled-acceptance');
     const attempts=await tx.notificationDeliveryAttempt.findMany({where:{notificationId:email.id},orderBy:{number:'asc'}});assert.deepEqual(attempts.map(a=>a.number),[1,2,3,4]);assert.deepEqual(attempts.map(a=>a.status),['FAILED','FAILED','FAILED','SENT']);assert.equal(attempts[3].providerMessageId,'controlled-acceptance');assert.equal(adapterRequests.filter(r=>r.key===email.id).length,4);assert.ok(adapterRequests.filter(r=>r.key===email.id).every(r=>r.body.to===a.admin.email));
     assert.equal((await request('/platform/notifications/'+email.id+'/retry',token,'POST')).status,409);assert.equal(await tx.auditLog.count({where:{entityId:email.id,actorId:root.id,action:'NOTIFICATION_RETRY'}}),1);
     const staleAt=new Date(Date.now()-130000),restart=await tx.notification.create({data:{schoolId:a.school.id,recipientId:a.admin.id,channel:'EMAIL',title:'Restart fixture',message:'Controlled local adapter only',status:'PROCESSING',attempts:1,lockedAt:staleAt}});await tx.notificationDeliveryAttempt.create({data:{notificationId:restart.id,number:1,status:'PROCESSING',createdAt:staleAt}});
     await new NotificationProcessingService(workerClient).process();const recovered=await tx.notification.findUnique({where:{id:restart.id}});assert.equal(recovered.status,'SENT');assert.equal(recovered.attempts,2);assert.deepEqual((await tx.notificationDeliveryAttempt.findMany({where:{notificationId:restart.id},orderBy:{number:'asc'}})).map(a=>a.status),['FAILED','SENT']);assert.equal(adapterRequests.filter(r=>r.key===restart.id).length,1);
     const exhausted=await tx.notification.create({data:{schoolId:a.school.id,recipientId:a.admin.id,channel:'EMAIL',title:'Exhausted restart fixture',message:'Controlled local adapter only',status:'PROCESSING',attempts:3,lockedAt:staleAt}});await tx.notificationDeliveryAttempt.create({data:{notificationId:exhausted.id,number:3,status:'PROCESSING',createdAt:staleAt}});
     await new NotificationProcessingService(workerClient).process();assert.equal((await tx.notification.findUnique({where:{id:exhausted.id}})).status,'FAILED');assert.equal(adapterRequests.filter(r=>r.key===exhausted.id).length,0,'Interrupted final attempts must not silently exceed the retry limit');
     const fresh=await tx.notification.create({data:{schoolId:a.school.id,recipientId:a.admin.id,channel:'EMAIL',title:'Live lease fixture',message:'Controlled local adapter only',status:'PROCESSING',attempts:1,lockedAt:new Date()}});await tx.notificationDeliveryAttempt.create({data:{notificationId:fresh.id,number:1,status:'PROCESSING'}});await new NotificationProcessingService(workerClient).process();assert.equal((await tx.notification.findUnique({where:{id:fresh.id}})).status,'PROCESSING');assert.equal(adapterRequests.filter(r=>r.key===fresh.id).length,0);
    }finally{if(previousEmailEndpoint===undefined)delete process.env.NOTIFICATION_EMAIL_ENDPOINT;else process.env.NOTIFICATION_EMAIL_ENDPOINT=previousEmailEndpoint;if(previousEmailToken===undefined)delete process.env.NOTIFICATION_EMAIL_TOKEN;else process.env.NOTIFICATION_EMAIL_TOKEN=previousEmailToken;await new Promise(resolve=>adapter.close(resolve));}
    await tx.aiGeneration.createMany({data:[{userId:root.id,schoolId:null,feature:'PLATFORM_FIXTURE',model:'fixture',promptVersion:'1',input:{},output:{},generationStatus:'COMPLETED',inputTokens:5,outputTokens:5},{userId:root.id,schoolId:a.school.id,feature:'SCHOOL_FIXTURE',model:'fixture',promptVersion:'1',input:{},output:{},generationStatus:'PENDING',inputTokens:999,outputTokens:999},{userId:root.id,schoolId:a.school.id,feature:'SCHOOL_FIXTURE',model:'fixture',promptVersion:'1',input:{},output:{},generationStatus:'COMPLETED',inputTokens:10,outputTokens:20}]});
    const usage=await request('/platform/ai-usage',token);assert.equal(usage.status,200);const schoolUsage=usage.body.find(r=>r.schoolId===a.school.id);assert.equal(schoolUsage.generationCount,1);assert.equal(schoolUsage.totalTokens,30);
    assert.equal(await tx.subscriptionInvoice.count({where:{schoolId:{in:ids}}}),0);
    assert.ok(await tx.auditLog.count({where:{schoolId:a.school.id}})>4);

    const schoolStatusPath='/platform/schools/'+a.school.id+'/status';
    assert.equal((await request(schoolStatusPath,null,'POST',{status:'SUSPENDED',reason:'Unauthorized'})).status,401);
    assert.equal((await request(schoolStatusPath,schoolToken,'POST',{status:'SUSPENDED',reason:'Unauthorized'})).status,403);
    assert.equal((await request(schoolStatusPath,supportToken,'POST',{status:'SUSPENDED',reason:'Unauthorized'})).status,403);
    assert.equal((await request(schoolStatusPath,token,'POST',{status:'UNKNOWN',reason:'Invalid'})).status,400);
    assert.equal((await request(schoolStatusPath,token,'POST',{status:'SUSPENDED',reason:' '})).status,400);
    assert.equal((await tx.school.findUnique({where:{id:a.school.id}})).status,'ACTIVE');
    const beforeSchoolSessions=await tx.user.findMany({where:{schoolId:a.school.id},select:{id:true,sessionVersion:true,status:true}});
    const beforeOtherSessions=await tx.user.findMany({where:{schoolId:b.school.id},select:{id:true,sessionVersion:true,status:true}});
    const beforeData={enrollments:await tx.studentEnrollment.count({where:{schoolId:a.school.id}}),subscriptions:await tx.schoolSubscription.findMany({where:{schoolId:a.school.id},orderBy:{id:'asc'}}),programs:await tx.schoolProgramEntitlement.count({where:{schoolId:a.school.id}})};
    const beforeStatusAudits=await tx.auditLog.count({where:{schoolId:a.school.id,action:'SCHOOL_STATUS_CHANGED'}});
    const suspended=await request(schoolStatusPath,token,'POST',{status:'SUSPENDED',reason:'Fixture suspension'});assert.equal(suspended.status,201);assert.equal(suspended.body.status,'SUSPENDED');
    assert.equal((await tx.school.findUnique({where:{id:a.school.id}})).status,'SUSPENDED');
    for(const prior of beforeSchoolSessions){const now=await tx.user.findUnique({where:{id:prior.id}});assert.equal(now.sessionVersion,prior.sessionVersion+1);assert.equal(now.status,prior.status);}
    assert.deepEqual(await tx.user.findMany({where:{schoolId:b.school.id},select:{id:true,sessionVersion:true,status:true}}),beforeOtherSessions);
    assert.equal((await tx.school.findUnique({where:{id:b.school.id}})).status,'ACTIVE');
    assert.equal(await tx.auditLog.count({where:{schoolId:a.school.id,action:'SCHOOL_STATUS_CHANGED'}}),beforeStatusAudits+1);
    const suspendedAudit=await tx.auditLog.findFirst({where:{schoolId:a.school.id,action:'SCHOOL_STATUS_CHANGED',metadata:{path:['next'],equals:'SUSPENDED'}}});assert.ok(suspendedAudit);assert.equal(suspendedAudit.actorId,root.id);assert.equal(suspendedAudit.metadata.previous,'ACTIVE');assert.equal(suspendedAudit.metadata.reason,'Fixture suspension');
    const guardianSuspended=await request('/parent/enrollments/'+enrollments[0].id+'/dashboard',parentToken);assert.equal(guardianSuspended.status,403);assert.match(guardianSuspended.body.message,/School access is suspended/);
    assert.equal((await request('/parent/enrollments/'+enrollments[1].id+'/dashboard',parentToken)).status,200);

    assert.equal((await request('/auth/me',schoolToken)).status,401);
    const suspendedLogin=await request('/auth/login',null,'POST',{username:a.admin.email,password:'School-password-123!',schoolSlug:a.school.slug});assert.equal(suspendedLogin.status,201);

    const suspendedAccess=await request('/schools/'+a.school.id+'/students',suspendedLogin.body.token);assert.equal(suspendedAccess.status,403);assert.match(suspendedAccess.body.message,/School access is suspended/);
    assert.equal((await request('/platform-access',suspendedLogin.body.token)).body.schoolStatus,'SUSPENDED');
    assert.equal((await request('/platform-access/support',suspendedLogin.body.token)).status,200);
    assert.equal((await request(schoolStatusPath,suspendedLogin.body.token,'POST',{status:'ACTIVE',reason:'Unauthorized self-reactivation'})).status,403);

    assert.equal((await request('/platform/schools/'+a.school.id+'/status',token,'POST',{status:'ACTIVE',reason:'Fixture reactivation'})).status,201);

    assert.equal((await tx.school.findUnique({where:{id:a.school.id}})).status,'ACTIVE');
    assert.equal((await request('/auth/me',suspendedLogin.body.token)).status,401);
    assert.equal((await request('/auth/me',schoolToken)).status,401);
    const restored=await request('/auth/login',null,'POST',{username:a.admin.email,password:'School-password-123!',schoolSlug:a.school.slug});assert.equal(restored.status,201);assert.equal((await request('/schools/'+a.school.id+'/students',restored.body.token)).status,200);
    assert.equal((await request('/platform-access',restored.body.token)).body.schoolStatus,'ACTIVE');
    for(const prior of beforeSchoolSessions)assert.equal((await tx.user.findUnique({where:{id:prior.id}})).sessionVersion,prior.sessionVersion+2);
    assert.equal(await tx.studentEnrollment.count({where:{schoolId:a.school.id}}),beforeData.enrollments);assert.equal(await tx.schoolProgramEntitlement.count({where:{schoolId:a.school.id}}),beforeData.programs);assert.deepEqual(await tx.schoolSubscription.findMany({where:{schoolId:a.school.id},orderBy:{id:'asc'}}),beforeData.subscriptions);
    assert.equal(await tx.auditLog.count({where:{schoolId:a.school.id,action:'SCHOOL_STATUS_CHANGED'}}),beforeStatusAudits+2);
    const activatedAudit=await tx.auditLog.findFirst({where:{schoolId:a.school.id,action:'SCHOOL_STATUS_CHANGED',metadata:{path:['next'],equals:'ACTIVE'}}});assert.equal(activatedAudit.metadata.previous,'SUSPENDED');assert.equal(activatedAudit.metadata.reason,'Fixture reactivation');assert.equal(activatedAudit.actorId,root.id);

    const replacement=await request('/platform/schools/'+a.school.id+'/admins/'+a.admin.id+'/replace',token,'POST',{email:'replacement-'+suffix+'@fixture.invalid',firstName:'Replacement',reason:'Fixture replacement'});assert.equal(replacement.status,201,JSON.stringify(replacement.body));assert.equal((await request('/auth/me',restored.body.token)).status,401);
    const replacementLogin=await request('/auth/login',null,'POST',{username:replacement.body.admin.email,password:replacement.body.temporaryPassword,schoolSlug:a.school.slug});assert.equal(replacementLogin.status,201);assert.equal(replacementLogin.body.requiresPasswordChange,true);
    const reset=await request('/platform/schools/'+a.school.id+'/admins/'+replacement.body.admin.id+'/reset',token,'POST');assert.equal(reset.status,201);assert.equal((await request('/auth/me',replacementLogin.body.token)).status,401);assert.notEqual((await tx.user.findUnique({where:{id:replacement.body.admin.id}})).passwordHash,reset.body.temporaryPassword);
    await assert.rejects(require('../scripts/bootstrap-platform-admin').bootstrap(client,'bootstrap@fixture.invalid'),/already exists/);
   }finally{await app.close();}
   throw rollback;
  },{timeout:110000}),e=>e===rollback);
  assert.equal(await db.school.count({where:{slug:{in:[input('a').shortName,input('b').shortName,input('settings-defaults').shortName]}}}),0);
  assert.equal(await db.user.count({where:{email:{endsWith:suffix+'@fixture.invalid'}}}),0);
 }finally{await db.$disconnect();}
});
