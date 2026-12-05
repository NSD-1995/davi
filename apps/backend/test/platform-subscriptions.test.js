require('reflect-metadata');
const test=require('node:test'),assert=require('node:assert/strict');
const {PlatformService}=require('../dist/platform/platform.service');
const {dateOnly,periodEnd,subscriptionState,moduleList}=require('../dist/platform/subscription-rules');
test('month ends, leap years and inclusive expiry are deterministic',()=>{
 assert.equal(periodEnd(dateOnly('2026-01-31'),'MONTHLY').toISOString().slice(0,10),'2026-02-27');
 assert.equal(periodEnd(dateOnly('2024-02-29'),'YEARLY').toISOString().slice(0,10),'2025-02-27');
 assert.equal(periodEnd(dateOnly('2026-11-01'),'MONTHLY').toISOString().slice(0,10),'2026-11-30');
 assert.throws(()=>dateOnly('2026-02-30'));assert.throws(()=>periodEnd(dateOnly('2026-01-01'),'CUSTOM'));assert.throws(()=>moduleList(['fees']));
});
test('validity is evaluated without a scheduler',()=>{
 const row={status:'TRIAL',startDate:new Date('2026-01-01'),endDate:new Date('2026-01-31'),graceDays:2};
 for(const [date,status] of [['2025-12-31','SCHEDULED'],['2026-01-31T23:59:59Z','TRIAL'],['2026-02-01','GRACE_PERIOD'],['2026-02-03','EXPIRED']])assert.equal(subscriptionState(row,new Date(date)),status);
 assert.equal(subscriptionState({...row,status:'SUSPENDED'},new Date('2026-01-15')),'SUSPENDED');assert.equal(subscriptionState({...row,status:'CANCELLED'},new Date('2026-01-15')),'CANCELLED');
});
test('access assignment never creates invoices or reads plan prices',async()=>{
 let saved,audit;const plan={id:'plan',code:'BASIC',name:'Core',isActive:true,features:['students'],aiQuota:0};
 for(const key of ['monthlyAmount','quarterlyAmount','yearlyAmount'])Object.defineProperty(plan,key,{get(){throw Error('Financial dependency');}});
 const tx={$queryRawUnsafe:async()=>[],schoolSubscription:{findFirst:async()=>null,create:async({data})=>(saved={id:'sub',...data})},auditLog:{create:async({data})=>(audit=data)},user:{findMany:async()=>[]}};
 const db={school:{findUnique:async()=>({id:'school'})},subscriptionPlan:{findUnique:async()=>plan},$transaction:async fn=>fn(tx)};
 await new PlatformService(db).createSubscription({schoolId:'school',planId:'plan',billingFrequency:'MONTHLY',startDate:'2026-11-01'});
 assert.equal(saved.endDate.toISOString().slice(0,10),'2026-11-30');assert.deepEqual(saved.enabledModules,['students']);assert.equal(audit.action,'SUBSCRIPTION_ASSIGNED');assert.equal(saved.nextInvoiceDate,undefined);
});
test('assignment locks school and rejects duplicate current subscription',async()=>{
 let locked=false;const tx={$queryRawUnsafe:async()=>{locked=true;},schoolSubscription:{findFirst:async()=>({id:'current'})}};
 const db={school:{findUnique:async()=>({id:'school'})},subscriptionPlan:{findUnique:async()=>({id:'plan',isActive:true,features:[]})},$transaction:async fn=>fn(tx)};
 await assert.rejects(new PlatformService(db).createSubscription({schoolId:'school',planId:'plan',billingFrequency:'MONTHLY',startDate:'2026-11-01'}),/already has/);assert.equal(locked,true);
});

test('UTC expiry and grace boundaries are inclusive through the final day and exclusive at the next midnight',()=>{
 const row={status:'ACTIVE',startDate:new Date('2026-01-01T00:00:00Z'),endDate:new Date('2026-01-31T00:00:00Z'),graceDays:2};
 for(const [time,status] of [['2025-12-31T23:59:59.999Z','SCHEDULED'],['2026-01-01T00:00:00.000Z','ACTIVE'],['2026-01-31T23:59:59.999Z','ACTIVE'],['2026-02-01T00:00:00.000Z','GRACE_PERIOD'],['2026-02-02T23:59:59.999Z','GRACE_PERIOD'],['2026-02-03T00:00:00.000Z','EXPIRED']])assert.equal(subscriptionState(row,new Date(time)),status,time);
 assert.equal(subscriptionState({...row,graceDays:0},new Date('2026-02-01T00:00:00Z')),'EXPIRED');
 assert.equal(subscriptionState({...row,endDate:null,currentPeriodEnd:row.endDate},new Date('2026-02-03')),'EXPIRED');
 assert.equal(subscriptionState({...row,status:'SUSPENDED'},new Date('2026-02-02')),'SUSPENDED');
 assert.equal(subscriptionState({...row,status:'CANCELLED'},new Date('2026-01-01')),'CANCELLED');
});
test('quarterly, half-yearly, trial and custom subscription validity preserves explicit dates',()=>{
 assert.equal(periodEnd(dateOnly('2026-01-31'),'QUARTERLY').toISOString().slice(0,10),'2026-04-29');
 assert.equal(periodEnd(dateOnly('2026-01-31'),'HALF_YEARLY').toISOString().slice(0,10),'2026-07-30');
 assert.equal(periodEnd(dateOnly('2026-01-01'),'TRIAL').toISOString().slice(0,10),'2026-01-30');
 assert.equal(periodEnd(dateOnly('2026-01-01'),'CUSTOM','2026-03-15').toISOString().slice(0,10),'2026-03-15');
 assert.throws(()=>periodEnd(dateOnly('2026-01-01'),'CUSTOM','2025-12-31'));
 assert.deepEqual(moduleList(['students','students','school']),['students','school']);
});
