const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),ts=require('typescript'),React=require('react'),{renderToStaticMarkup}=require('react-dom/server');
function render(tab,data,error=''){
 let index=0;const states=[tab,{search:'',schoolId:'',role:'',status:'',from:'',to:'',sort:'createdAt',direction:'desc'},1,data,error,false,undefined,0];
 const exports={};new Function('exports','require',ts.transpileModule(fs.readFileSync('apps/web/components/platform-people.tsx','utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,jsx:ts.JsxEmit.ReactJSX}}).outputText)(exports,name=>name==='react'?{...React,useEffect(){},useState:initial=>React.useState(index<states.length?states[index++]:initial)}:name.endsWith('/auth-context')?{useAuth:()=>({session:{token:'fixture'},can:()=>false})}:name.endsWith('/api')?{}:require(name));
 return renderToStaticMarkup(React.createElement(exports.PlatformPeople));
}
test('People renders six directory tabs, backend pagination and an accurate empty state',()=>{
 const html=render('students',{items:[],total:0});assert.match(html,/School Administrators/);assert.match(html,/No people match/);assert.match(html,/0 accounts/);assert.match(html,/Registered from/);assert.match(html,/Previous/);assert.match(html,/Next/);assert.doesNotMatch(html,/Export|Promotional campaign/);
});
test('People overview distinguishes identities, accounts and memberships without fabricated activity',()=>{
 const html=render('overview',{counts:{parents:1},uniquePeople:2,accounts:3,activated:1,inactive:1,pending:1,parentSchoolMemberships:2,studentSchoolMemberships:1,growth:[],programs:[],definitions:'Role populations overlap.'});assert.match(html,/Unique People/);assert.match(html,/Unique Registered Accounts/);assert.match(html,/Parent School Memberships/);assert.match(html,/Role populations overlap/);assert.doesNotMatch(html,/last active|Engagement score|undefined/);
});
test('People displays API errors with retry',()=>{assert.match(render('parents',undefined,'Access denied'),/role="alert"/);assert.match(render('parents',undefined,'Access denied'),/Access denied/);assert.match(render('parents',undefined,'Access denied'),/Retry/);});
