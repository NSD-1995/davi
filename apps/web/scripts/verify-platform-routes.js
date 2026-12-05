const {spawn}=require('node:child_process');
const fs=require('node:fs');
const path=require('node:path');
const routes=['/davi/login','/davi/dashboard','/davi/schools','/davi/subscriptions','/davi/curriculum-studio','/davi/notifications','/davi/support','/davi/settings','/account-access'];
const port=Number(process.env.DAVI_SMOKE_PORT||3002);
const child=spawn(process.execPath,[require.resolve('next/dist/bin/next'),'start','-p',String(port)],{cwd:path.resolve(__dirname,'..'),windowsHide:true,stdio:['ignore','pipe','pipe']});
let ready=false,failed=false;
child.stdout.on('data',b=>{if(/Ready in/.test(b.toString()))ready=true;});
child.stderr.on('data',b=>{if(/EADDRINUSE|Error:/.test(b.toString()))failed=true;});
child.on('error',()=>{failed=true;});
(async()=>{
 try{
  const deadline=Date.now()+30000;
  while(!ready&&!failed&&Date.now()<deadline)await new Promise(r=>setTimeout(r,100));
  if(!ready||failed)throw Error('Owned production preview did not start. Ensure the smoke port is free.');
  const results=await Promise.all(routes.map(async route=>{const r=await fetch(`http://localhost:${port}${route}`,{signal:AbortSignal.timeout(15000)});await r.text();return {route,status:r.status};}));
  fs.writeFileSync(path.resolve(__dirname,'../../../outputs/platform-route-smoke.json'),JSON.stringify(results,null,2)+'\n');
  if(results.some(r=>r.status!==200))throw Error('A platform route did not return HTTP 200.');
  console.log(`PASS: ${results.length} production routes returned HTTP 200. This is route availability, not authenticated browser interaction or visual QA.`);
 }finally{child.kill();}
})().catch(e=>{console.error(e.message);process.exitCode=1;});
