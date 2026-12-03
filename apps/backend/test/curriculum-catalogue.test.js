require('reflect-metadata');
const {test}=require('node:test'),assert=require('node:assert/strict');
const {structureSource}=require('../dist/curriculum/source-structure');
const {sampleCurriculum}=require('../dist/curriculum/curriculum-seeds');
const {CurriculumImportController}=require('../dist/curriculum/curriculum-import.controller');
const {CurriculumService}=require('../dist/curriculum/curriculum.service');
const {flatten,publishable}=require('../dist/curriculum/curriculum.dto');
const id='11111111-1111-4111-8111-111111111111';
test('delete is platform-only, revision-protected and retains version content and references',async()=>{
 let update,audit;const tx={curriculumVersion:{findUnique:async()=>({id,revision:3,status:'PUBLISHED'}),updateMany:async q=>{update=q;return {count:1};}}};
 const service=new CurriculumService({$transaction:fn=>fn(tx)},{},{});service.platform=async user=>{if(user.schoolId)throw Error('Platform required');};service.audit=async(...args)=>{audit=args;};
 await assert.rejects(service.deleteVersion({id,schoolId:id},id,{revision:3}),/Platform required/);
 await assert.rejects(service.deleteVersion({id},id,{revision:2}),/Version changed/);
 assert.deepEqual(await service.deleteVersion({id},id,{revision:3}),{deleted:true});assert.deepEqual(update.where,{id,revision:3,status:'PUBLISHED'});assert.deepEqual(update.data,{status:'ARCHIVED',revision:{increment:1}});assert.equal(audit[2],'CURRICULUM_VERSION_DELETED');assert.equal(audit[4].softDelete,true);
 tx.curriculumVersion.updateMany=async()=>({count:0});await assert.rejects(service.deleteVersion({id},id,{revision:3}),/Version changed/);
});
test('source transcription classifies explicit headings without inventing content or guidance',()=>{
 const base=sampleCurriculum(),source='Subject: Mathematics\nUnit 1: Counting\nCount three blocks.\nRecognise numerals 1–3.\nSubject: Language\nUnit 1: Listening\nListen to familiar words.';
 const c=structureSource(source,base,'UPLOAD_TEST'),topics=flatten(c);
 assert.deepEqual(topics.map(t=>t.topic.description),['Count three blocks.','Recognise numerals 1–3.','Listen to familiar words.']);
 assert.equal(c.categories[0].domains.length,2);assert.equal(topics[0].unit.title,'Counting');
 for(const {topic} of topics){assert.equal(topic.sourceEvidence,topic.description);assert.deepEqual(topic.activities,[]);assert.deepEqual(topic.competencies,[]);assert.equal(topic.suggestedMinutes,0);assert.deepEqual(topic.sourceReferences,['UPLOAD_TEST']);}
 assert.equal(flatten(publishable(c)).length,3);assert.equal(flatten(base).length,9);
 assert.throws(()=>structureSource('Subject: Empty',base,'UPLOAD_EMPTY'),/No source topics/);
});
test('structured import atomically saves content, source and audit with revision protection',async()=>{
 let content,saved,audit,removed=false;const base=sampleCurriculum();const tx={curriculumVersion:{updateMany:async q=>{assert.deepEqual(q.where,{id,status:'DRAFT',revision:3});content=q.data.content;return {count:1};}},aiGeneration:{create:async({data})=>{saved=data;return {...data,createdAt:new Date()};}}};
 const service={platform:async()=>{},version:async()=>({revision:3,status:'DRAFT',content:base}),db:{$transaction:fn=>fn(tx)},audit:async(...args)=>{audit=args;}};
 const storage={put:async()=>{},remove:async()=>{removed=true;}};const controller=new CurriculumImportController(service,{},storage);
 await controller.import({user:{id}},id,{originalname:'curriculum.txt',buffer:Buffer.from('Subject: Mathematics\nUnit 1: Counting\nCount three large blocks with adult support.')},{structure:'true',revision:'3'});
 assert.equal(flatten(content).length,1);assert.equal(saved.output.sourceName,'curriculum.txt');assert.ok(saved.output.fingerprint);assert.equal(audit[2],'CURRICULUM_SOURCE_UPLOADED');assert.equal(removed,false);
 tx.curriculumVersion.updateMany=async()=>({count:0});await assert.rejects(controller.import({user:{id}},id,{originalname:'curriculum.txt',buffer:Buffer.from('Count three large blocks with adult support.')},{structure:'true',revision:'3'}),/Version changed/);assert.equal(removed,true);
});
test('JSON import preserves prepared hierarchy and rejects invalid content',async()=>{
 const base=sampleCurriculum();let saved;const tx={curriculumVersion:{updateMany:async q=>{saved=q.data.content;return {count:1};}},aiGeneration:{create:async({data})=>data}};
 const controller=new CurriculumImportController({platform:async()=>{},version:async()=>({revision:1,status:'DRAFT',content:base}),db:{$transaction:fn=>fn(tx)},audit:async()=>{}},{},{put:async()=>{},remove:async()=>{}});
 const file={originalname:'prepared.json',buffer:Buffer.from(JSON.stringify(base))};await controller.import({user:{id}},id,file,{structure:'true',revision:'1'});assert.deepEqual(saved,base);
 await assert.rejects(controller.import({user:{id}},id,{...file,buffer:Buffer.from('{"unrecognised":"invalid prepared curriculum"}')},{structure:'true',revision:'1'}),/valid DAVI curriculum JSON/);
});
test('original document endpoint enforces platform access and returns exact stored bytes',async()=>{
 const bytes=Buffer.from('%PDF-source'),headers={};let sent;const controller=new CurriculumImportController({platform:async()=>{},version:async()=>({}),db:{aiGeneration:{findFirst:async q=>{assert.equal(q.where.schoolId,null);assert.deepEqual(q.where.input,{path:['versionId'],equals:id});return {output:{storageKey:id+'.pdf'}};}}}},{},{get:async()=>bytes});
 await controller.document({user:{id}},id,{set:h=>Object.assign(headers,h),send:b=>{sent=b;}});assert.equal(headers['Content-Type'],'application/pdf');assert.equal(headers['Cache-Control'],'private, no-store');assert.equal(sent,bytes);
 const denied=new CurriculumImportController({platform:async()=>{throw Error('Platform required');}},{},{});await assert.rejects(denied.document({user:{id,schoolId:id}},id,{}),/Platform required/);
});
test('new drafts copy source references while leaving the published version unchanged',async()=>{
 const source={createdAt:new Date(),model:'document-extraction',provider:'local',promptVersion:'source-upload-v2',output:{storageKey:id+'.txt',sourceText:'Preserved source content'}};let copied;
 const base={id,templateId:id,content:sampleCurriculum(),template:{}};const tx={curriculumVersion:{create:async({data})=>({...data,id:'draft'})},aiGeneration:{findMany:async()=>[source],create:async({data})=>{copied=data;return {id:'copied-source'};}}};const service=new CurriculumService({$transaction:fn=>fn(tx)},{},{});service.platform=async()=>{};service.version=async()=>base;service.audit=async()=>{};
 await service.newVersion({id},id,{label:'1.1'});assert.deepEqual(copied.output,source.output);assert.equal(copied.input.versionId,'draft');assert.equal(copied.input.copiedFromVersionId,id);assert.equal(base.id,id);
});
test('PDF and DOCX uploads use real document extraction without an AI provider',async()=>{
 const PDFDocument=require('pdfkit'),JSZip=require('jszip');
 const text='Count three large blocks with adult support.';
 const doc=new PDFDocument(),parts=[];doc.on('data',b=>parts.push(b));const ready=new Promise(resolve=>doc.on('end',resolve));doc.text('Subject: Mathematics').text('Unit 1: Counting').text(text);doc.end();await ready;
 const zip=new JSZip();zip.file('[Content_Types].xml','<?xml version="1.0"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/></Types>');zip.file('_rels/.rels','<?xml version="1.0"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/></Relationships>');zip.file('word/document.xml','<?xml version="1.0"?><w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:body>'+['Subject: Mathematics','Unit 1: Counting',text].map(t=>'<w:p><w:r><w:t>'+t+'</w:t></w:r></w:p>').join('')+'</w:body></w:document>');
 for(const [name,buffer] of [['prepared.pdf',Buffer.concat(parts)],['prepared.docx',await zip.generateAsync({type:'nodebuffer'})]]){
  let saved;const tx={curriculumVersion:{updateMany:async q=>{saved=q.data.content;return {count:1};}},aiGeneration:{create:async({data})=>data}};
  const controller=new CurriculumImportController({platform:async()=>{},version:async()=>({revision:1,status:'DRAFT',content:sampleCurriculum()}),db:{$transaction:fn=>fn(tx)},audit:async()=>{}},{},{put:async()=>{},remove:async()=>{}});
  const result=await controller.import({user:{id}},id,{originalname:name,buffer},{structure:'true',revision:'1'});assert.ok(result.sourceText.includes(text),name);assert.equal(flatten(saved).length,1);assert.equal(flatten(saved)[0].topic.description,text);
 }
});
