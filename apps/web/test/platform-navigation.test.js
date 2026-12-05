const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),ts=require('typescript'),React=require('react'),{renderToStaticMarkup}=require('react-dom/server');
function load(path,resolve){const out={};new Function('exports','require',ts.transpileModule(fs.readFileSync(path,'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,jsx:ts.JsxEmit.ReactJSX,target:ts.ScriptTarget.ES2020}}).outputText)(out,n=>resolve?.(n)||require(n));return out;}
const modules=['dashboard','schools','people','subscriptions','curriculum-studio','notifications','support','settings'];
test('all eight primary modules have an explicit route or an allowed workspace destination',async()=>{
 const Page=load('apps/web/app/(admin)/davi/[workspace]/page.tsx',n=>n==='next/navigation'?{redirect:url=>{throw Error(url)},notFound:()=>{throw Error('NOT_FOUND')}}:n.endsWith('/platform-dashboard')?{PlatformDashboard:()=>null}:null).default;
 for(const workspace of modules){if(fs.existsSync('apps/web/app/(admin)/davi/'+workspace+'/page.tsx'))continue;assert.ok(await Page({params:Promise.resolve({workspace})}),workspace);}
 await assert.rejects(Page({params:Promise.resolve({workspace:'unknown-module'})}),/NOT_FOUND/);
});
test('platform root redirects to Dashboard',()=>{const Page=load('apps/web/app/(admin)/davi/page.tsx',n=>n==='next/navigation'?{redirect:url=>{throw Error(url)}}:null).default;assert.throws(Page,/\/davi\/dashboard/);});
function system(name,tab){let index=0;const data={counts:[],templates:[],items:[],total:0,emailConfigured:false};const out=load('apps/web/components/platform-system.tsx',n=>n==='react'?{...React,useEffect(){},useState(initial){const i=index++;const value=name==='PlatformNotifications'?(i===0?data:initial):(i===2?{email:'Not configured'}:i===5?{items:[],total:0}:initial);return React.useState(value);}}:n.endsWith('/api')?{}:n==='./ui'?{PageHeader:({title})=>React.createElement('h1',null,title),LoadingState:()=>null,ErrorState:()=>null,EmptyState:()=>null,Field:({children})=>React.createElement('div',null,children),Modal:()=>null,FormActions:()=>null,StatusBadge:()=>null}:n==='./platform-operations'?{Pagination:()=>null}:null);return renderToStaticMarkup(React.createElement(out[name],{initialTab:tab,accounts:React.createElement('p',null,'Platform account management')}));}
test('all Settings and Notifications tabs are valid deep links with one active section',()=>{
 for(const [component,path,tabs] of [['PlatformSystem','settings',['General','Account and Security','Educational Programs','Subscription Defaults','AI Configuration','Notification Configuration','Audit Logs','System Health']],['PlatformNotifications','notifications',['Overview','Templates','Announcements','Delivery Logs','Configuration']]]){
  for(const tab of tabs){const html=system(component,tab);assert.ok(html.includes('href="/davi/'+path+'?tab='+encodeURIComponent(tab)+'"'),tab);assert.equal((html.match(/aria-current="page"/g)||[]).length,1,tab);}
  const fallback=system(component,'invalid-tab');assert.ok(fallback.includes('class="active"'),component);
 }
 assert.match(system('PlatformSystem','Notification Configuration'),/href="\/davi\/notifications\?tab=Configuration"/);
});
test('Curriculum deep links select the matching view and preserve the school filter',()=>{
 for(const tab of ['studio','assignments','usage']){let view;const out=load('apps/web/app/(admin)/davi/curriculum-studio/page.tsx',n=>n==='next/navigation'?{useSearchParams:()=>new URLSearchParams({tab,schoolId:'school/a'})}:n.endsWith('/auth-context')?{useAuth:()=>({session:{token:'fixture'}})}:n.endsWith('/platform-dashboard')?{PlatformAiUsageWorkspace:()=>{view='usage';return null}}:n.endsWith('/platform-curriculum-assignments')?{PlatformCurriculumAssignments:()=>{view='assignments';return null}}:n==='./book-studio'?{default:()=>{view='studio';return null}}:null);const html=renderToStaticMarkup(React.createElement(out.default));assert.equal(view,tab);assert.equal((html.match(/aria-current="page"/g)||[]).length,1);assert.match(html,/schoolId=school%2Fa/);}
});
test('People and school-detail route entries pass their selected section through to the workspace',async()=>{
 for(const [path,name,tab] of [['people','PlatformPeople','parents'],['schools/[schoolId]','PlatformSchoolDetail','Access']]){const Page=load('apps/web/app/(admin)/davi/'+path+'/page.tsx',n=>n.includes('/components/')?{[name]:()=>null}:null).default;const element=await Page({searchParams:Promise.resolve({tab})});assert.equal(element.props.initialTab,tab);}
});
test('route configuration redirects every legacy platform URL before page streaming',async()=>{
 const {pathToFileURL}=require('node:url'),path=require('node:path');const config=(await import(pathToFileURL(path.resolve('apps/web/next.config.mjs')).href)).default('phase-production-build');const redirects=await config.redirects();
 for(const source of ['/davi','/davi/reports','/davi/users','/davi/usage','/davi/billing','/davi/payments','/davi/invoices','/davi/pricing']){const entry=redirects.find(r=>r.source===source);assert.ok(entry,source);assert.equal(entry.permanent,false);assert.ok(entry.destination.startsWith('/davi/'));}
 assert.equal(redirects.find(r=>r.source==='/davi/users').destination,'/davi/settings?tab=Account%20and%20Security');
});
test('platform middleware allows modules and authentication but rewrites unknown modules outside the client layout',()=>{
 const out=load('apps/web/middleware.ts',n=>n==='next/server'?{NextResponse:{next:()=>({action:'next'}),rewrite:url=>({action:'rewrite',pathname:url.pathname})}}:n==='./lib/school-routes'?{schoolRoute:()=>({slug:null})}:null);
 const request=pathname=>({nextUrl:{pathname,clone:()=>new URL('http://localhost'+pathname)}});
 for(const module of [...modules,'login','reset-password'])assert.equal(out.middleware(request('/davi/'+module)).action,'next');
 assert.deepEqual(out.middleware(request('/davi/unknown-module')),{action:'rewrite',pathname:'/not-found'});assert.ok(out.config.matcher.includes('/davi/:path*'));
});
