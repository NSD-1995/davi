require('reflect-metadata');
const test=require('node:test'),assert=require('node:assert/strict');
const {NotificationProcessingService}=require('../dist/notifications/notification-processing.service');
const {renderNotificationText}=require('../dist/notifications/template-rendering');
const {queueSubscriptionReminders}=require('../dist/notifications/subscription-reminders');
function fixture(channel='EMAIL'){
 const row={id:'notice',schoolId:'school',recipientId:'recipient',channel,title:'Test',message:'A plain text message',status:'PENDING',attempts:0};const history=[];
 const db={notification:{
 findMany:async()=>row.status==='PENDING'?[{...row}]:[],
 updateMany:async({where,data})=>{if(where.id&&where.status===row.status&&(where.attempts===undefined||where.attempts===row.attempts)){Object.assign(row,data,{attempts:row.attempts+(data.attempts?.increment||0)});return {count:1};}return {count:0};},
 update:async({data})=>Object.assign(row,data)
 },notificationDeliveryAttempt:{create:async({data})=>{history.push(data);},update:async({where,data})=>Object.assign(history.find(row=>row.number===where.notificationId_number.number),data),updateMany:async()=>({count:0})},user:{findFirst:async()=>({email:'fixture@example.invalid'})},$transaction:async fn=>fn(db)};
 return {db,row,history};
}
test('email without a provider acknowledgement is failed rather than recorded as sent',async()=>{const f=fixture(),oldFetch=global.fetch,oldEndpoint=process.env.NOTIFICATION_EMAIL_ENDPOINT,oldMax=process.env.NOTIFICATION_MAX_ATTEMPTS;process.env.NOTIFICATION_EMAIL_ENDPOINT='https://fixture.invalid/send';process.env.NOTIFICATION_MAX_ATTEMPTS='1';global.fetch=async()=>({ok:true,json:async()=>({})});try{await new NotificationProcessingService(f.db).process();assert.equal(f.row.status,'FAILED');assert.equal(f.history[0].status,'FAILED');}finally{global.fetch=oldFetch;if(oldEndpoint===undefined)delete process.env.NOTIFICATION_EMAIL_ENDPOINT;else process.env.NOTIFICATION_EMAIL_ENDPOINT=oldEndpoint;if(oldMax===undefined)delete process.env.NOTIFICATION_MAX_ATTEMPTS;else process.env.NOTIFICATION_MAX_ATTEMPTS=oldMax;}});
test('superseded subscription periods do not send stale expiry reminders',async()=>{let queued=0;const rows=[{id:'old',schoolId:'school',status:'ACTIVE',startDate:new Date('2026-01-01'),endDate:new Date('2026-01-31')},{id:'current',schoolId:'school',status:'ACTIVE',startDate:new Date('2026-02-01'),endDate:new Date('2026-12-31')}];const tx={user:{findMany:async()=>[{id:'admin',firstName:'Admin'}]},notificationTemplate:{findUnique:async()=>null},notification:{createMany:async()=>{queued++;}}};const db={platformSetting:{findUnique:async()=>({value:{reminderDays:[7]}})},schoolSubscription:{findMany:async()=>rows,findFirst:async()=>rows[1]},$transaction:async fn=>fn(tx)};await queueSubscriptionReminders(db,new Date('2026-02-02'));assert.equal(queued,0);});
test('template substitution rejects unsupported/missing variables and malformed syntax',()=>{
 assert.equal(renderNotificationText('Hello {{schoolName}}',{schoolName:'<School>'}),'Hello <School>');
 assert.throws(()=>renderNotificationText('{{token}}',{token:'private'}));assert.throws(()=>renderNotificationText('{{adminName}}',{}));assert.throws(()=>renderNotificationText('{{bad syntax}}',{}));
});
test('email acceptance is SENT, never confirmed delivery; claims and repeated processing prevent duplicate requests',async()=>{
 const f=fixture(),previousFetch=global.fetch,previous=process.env.NOTIFICATION_EMAIL_ENDPOINT;let sent=0,key;
 process.env.NOTIFICATION_EMAIL_ENDPOINT='https://fixture.invalid/send';
 global.fetch=async(_url,request)=>{sent++;key=request.headers['Idempotency-Key'];return {ok:true,json:async()=>({id:'provider-accepted'})};};
 try{await Promise.all([new NotificationProcessingService(f.db).process(),new NotificationProcessingService(f.db).process()]);await new NotificationProcessingService(f.db).process();assert.equal(sent,1);assert.equal(key,'notice');assert.equal(f.row.status,'SENT');assert.equal(f.row.deliveredAt,undefined);assert.equal(f.history.length,1);assert.equal(f.row.providerMessageId,'provider-accepted');}
 finally{global.fetch=previousFetch;if(previous===undefined)delete process.env.NOTIFICATION_EMAIL_ENDPOINT;else process.env.NOTIFICATION_EMAIL_ENDPOINT=previous;}
});
test('provider errors persist safe failure history and retry eligibility without leaking errors',async()=>{
 const f=fixture(),previousFetch=global.fetch,previous=process.env.NOTIFICATION_EMAIL_ENDPOINT,oldMax=process.env.NOTIFICATION_MAX_ATTEMPTS;
 process.env.NOTIFICATION_EMAIL_ENDPOINT='https://fixture.invalid/send';process.env.NOTIFICATION_MAX_ATTEMPTS='1';global.fetch=async()=>{throw Error('secret-provider-token');};
 try{await new NotificationProcessingService(f.db).process();assert.equal(f.row.status,'FAILED');assert.equal(f.history[0].status,'FAILED');assert.equal(JSON.stringify(f).includes('secret-provider-token'),false);assert.ok(f.row.nextAttemptAt>Date.now());
 // Manual retry keeps a stable provider key and lifetime attempt numbering.
 f.row.status='PENDING';global.fetch=async(_url,request)=>{assert.equal(request.headers['Idempotency-Key'],'notice');return {ok:true,json:async()=>({id:'recovered'})};};await new NotificationProcessingService(f.db).process();assert.equal(f.row.status,'SENT');assert.deepEqual(f.history.map(a=>a.number),[1,2]);}
 finally{global.fetch=previousFetch;if(previous===undefined)delete process.env.NOTIFICATION_EMAIL_ENDPOINT;else process.env.NOTIFICATION_EMAIL_ENDPOINT=previous;if(oldMax===undefined)delete process.env.NOTIFICATION_MAX_ATTEMPTS;else process.env.NOTIFICATION_MAX_ATTEMPTS=oldMax;}
});
test('subscription reminders keep stable per-period keys across repeated scheduler runs',async()=>{
 const keys=new Set();let queued=0;
 const tx={user:{findMany:async()=>[{id:'admin',firstName:'Admin'}]},notificationTemplate:{findUnique:async()=>null},notification:{createMany:async({data})=>{for(const row of data)if(!keys.has(row.dedupeKey)){keys.add(row.dedupeKey);queued++;}}}};
 const db={platformSetting:{findUnique:async()=>({value:{reminderDays:[7]}})},schoolSubscription:{findFirst:async()=>({id:'sub'}),findMany:async()=>[{id:'sub',schoolId:'school',status:'TRIAL',startDate:new Date('2026-01-01'),endDate:new Date('2026-01-31')}]},$transaction:async fn=>fn(tx)};
 await queueSubscriptionReminders(db,new Date('2026-01-25'));await queueSubscriptionReminders(db,new Date('2026-01-25'));assert.equal(queued,1);assert.match([...keys][0],/^TRIAL_EXPIRY_REMINDER:/);
});

test('each notification receives a fresh claim lease even after a slow earlier delivery',async t=>{
 t.mock.timers.enable({apis:['Date'],now:Date.parse('2026-12-05T00:00:00Z')});t.after(()=>t.mock.timers.reset());
 const rows=[{id:'first',channel:'IN_APP',status:'PENDING',attempts:0},{id:'second',channel:'IN_APP',status:'PENDING',attempts:0}],leases=[];
 const db={notification:{findMany:async()=>rows.map(r=>({...r})),updateMany:async({where,data})=>{const row=rows.find(r=>r.id===where.id&&r.status===where.status);if(!row)return {count:0};leases.push(data.lockedAt.getTime());Object.assign(row,data,{attempts:row.attempts+1});return {count:1};},update:async({where,data})=>{Object.assign(rows.find(r=>r.id===where.id),data);if(where.id==='first')t.mock.timers.tick(180001);}},notificationDeliveryAttempt:{updateMany:async()=>({count:0}),create:async()=>{},update:async()=>{}},$transaction:async fn=>fn(db)};
 await new NotificationProcessingService(db).process();assert.equal(leases.length,2);assert.equal(leases[1]-leases[0],180001,'The second lease must start when it is claimed, not when the batch was scanned');
});

 test('a stale batch snapshot cannot claim a newer pending attempt from another worker',async()=>{
  const f=fixture('IN_APP'),find=f.db.notification.findMany;f.db.notification.findMany=async()=>{const snapshot=await find();f.row.attempts=1;return snapshot;};
  await new NotificationProcessingService(f.db).process();assert.equal(f.row.status,'PENDING');assert.equal(f.row.attempts,1);assert.equal(f.history.length,0);
 });
