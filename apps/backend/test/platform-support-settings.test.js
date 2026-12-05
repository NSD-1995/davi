require('reflect-metadata');const {test}=require('node:test'),assert=require('node:assert/strict'),{PlatformService}=require('../dist/platform/platform.service');
test('settings reject prototype-property and unsupported keys as validation errors without writes',async()=>{
 let writes=0;const db={platformSetting:{upsert:async()=>{writes++;},findMany:async()=>[]},auditLog:{create:async()=>{}},$transaction:async fn=>fn(db)};
 for(const key of ['constructor','__proto__','toString','unknown'])await assert.rejects(new PlatformService(db).saveSettings('actor',[{key,value:{}}]),e=>e.getStatus?.()===400,key);
 assert.equal(writes,0);
});
test('support rejects malformed privacy flags and non-text replies before writing messages',async()=>{
 let writes=0;const db={platformSupportTicket:{findUnique:async()=>({id:'ticket',schoolId:null,status:'OPEN',priority:'NORMAL'}),update:async()=>({})},platformSupportMessage:{create:async()=>{writes++;}},auditLog:{create:async()=>{}},$transaction:async fn=>fn(db)};
 for(const body of [{reply:'A public response',internal:'false'},{reply:{text:'A response'}},{status:'NOT_VALID'},{priority:'NOT_VALID'},{reply:' '},{reply:'x'.repeat(10001)}])await assert.rejects(new PlatformService(db).updateSupportTicket({id:'actor'},'ticket',body),e=>e.getStatus?.()===400);
 assert.equal(writes,0);
});
