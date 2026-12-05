require('reflect-metadata');
const {test}=require('node:test');const assert=require('node:assert/strict');
const {directoryQuery,maskedContact,PlatformPeopleService}=require('../dist/platform/platform-people');
test('People filters reject bulk export, invalid sorting, dates and unbounded pagination',()=>{
 for(const q of [{page:0},{page:100001},{export:true},{sort:'passwordHash'},{status:'OTHER'},{from:'2026-02-30'},{from:'2026-12-05',to:'2026-01-01'}])assert.throws(()=>directoryQuery(q));
 assert.equal(directoryQuery({page:'2'}).page,2);assert.equal(maskedContact('adult@example.invalid'),'••••');assert.equal(maskedContact(null),null);
});
test('People authorization rejects school actors and inactive/absent platform grants',async()=>{
 const s=new PlatformPeopleService({userRole:{findMany:async()=>[]}});
 await assert.rejects(s.authorize({id:'school',schoolId:'s'},'platform.people.students'));
 await assert.rejects(s.authorize({id:'platform'},'platform.people.contacts'));
});
test('People lists mask contacts, paginate in database, select minimum fields and audit individual reveal',async()=>{
 let query,audits=0;const tx={user:{findMany:async q=>{query=q;return [{id:'u',email:'adult@invalid',phone:'123'}]},count:async()=>26},auditLog:{create:async()=>{audits++}}};
 const db={userRole:{findMany:async()=>[{role:{code:'SUPER_ADMIN',rolePermissions:[]}}]},$transaction:async cb=>cb(tx)};
 const s=new PlatformPeopleService(db),user={id:'owner',schoolId:null};
 const result=await s.directory(user,'parents',{page:'2',schoolId:'school-a'});
 assert.equal(result.items[0].email,'••••');assert.equal(result.items[0].phone,'••••');assert.equal(query.take,25);assert.equal(query.skip,25);assert.equal(query.select.passwordHash,undefined);assert.match(JSON.stringify(query.where),/school-a/);assert.equal(audits,0);
 const revealed=await s.directory(user,'parents',{},'u',true);assert.equal(revealed.items[0].email,'adult@invalid');assert.equal(audits,1);
 await assert.rejects(s.directory(user,'students',{},'u',true));
 await s.directory(user,'students',{});assert.equal(query.select.email,undefined);assert.equal(query.select.phone,undefined);assert.equal(query.select.student.select.birthDate,undefined);
});
test('Contact permission is separate from directory access and missing details cannot reveal contacts',async()=>{
 const db={userRole:{findMany:async()=>[{role:{code:'SUPPORT_ADMIN',rolePermissions:[{permission:{code:'platform.people.parents'}}]}}]}};
 const s=new PlatformPeopleService(db);await assert.rejects(s.directory({id:'support'},'parents',{},'u',true));
});
