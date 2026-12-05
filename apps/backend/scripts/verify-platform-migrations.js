// Validate additive migrations against a disposable copy of the local schema.
const { spawnSync } = require('node:child_process');
const { randomBytes } = require('node:crypto');
const { readFileSync } = require('node:fs');
const path = require('node:path');
const url = new URL(process.env.DATABASE_URL);
if (!['localhost', '127.0.0.1'].includes(url.hostname)) throw new Error('Only a local development database is supported.');
const database = 'davi_migration_test_' + randomBytes(6).toString('hex');
const env = {...process.env, PGHOST:url.hostname, PGPORT:url.port||'5432', PGUSER:decodeURIComponent(url.username), PGPASSWORD:decodeURIComponent(url.password)};
function run(command, args, input) {
  const result = spawnSync(command,args,{env,input,encoding:'utf8',maxBuffer:32*1024*1024,windowsHide:true});
  if(result.status!==0) throw new Error(`${command} failed: ${result.stderr||result.error}`);
  return result.stdout;
}
const sql=(name,input)=>run('psql',['-X','--set','ON_ERROR_STOP=1','-d',name],input);
let created=false;
try {
  const schema=run('pg_dump',['--schema-only','--no-owner','--no-acl','-d',url.pathname.slice(1)]);
  sql('postgres',`CREATE DATABASE "${database}";`);created=true;
  sql(database,schema);
  const applied=new Set(run('psql',['-X','-At','-d',url.pathname.slice(1),'-c','SELECT migration_name FROM "_prisma_migrations" WHERE finished_at IS NOT NULL AND rolled_back_at IS NULL']).trim().split(/\r?\n/));
  const pending=['202612030001_platform_access','202612030002_notification_delivery','202612030003_notification_attempts','202612030004_curriculum_access_revocation','202612030005_curriculum_program_access','202612030006_school_contact_details','202612030007_support_categories','202612050001_platform_people_permissions'].filter(name=>!applied.has(name));
  for (const migration of pending) {
    sql(database,readFileSync(path.join(__dirname,'../prisma/migrations',migration,'migration.sql'),'utf8'));
  }
  sql(database,`SELECT "sessionVersion" FROM "User" LIMIT 0; SELECT "enabledModules","graceDays" FROM "SchoolSubscription" LIMIT 0; SELECT "attempts" FROM "Notification" LIMIT 0; SELECT * FROM "NotificationTemplate" LIMIT 0;`);
  console.log(`PASS: ${pending.length} pending additive migrations applied to an isolated schema copy; current baseline also loaded successfully.`);
} finally {
  if(created && /^davi_migration_test_[0-9a-f]{12}$/.test(database)) sql('postgres',`DROP DATABASE "${database}";`);
}

