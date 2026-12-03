const {test}=require('node:test'),assert=require('node:assert/strict');
const {buildInstructionalSequence,sequenceConfiguration,currentTasks}=require('../dist/curriculum/instructional-sequence');
const {sampleCurriculum}=require('../dist/curriculum/curriculum-seeds');
const {renderNumberFlashcards,renderWorksheet,quantitySvg}=require('../dist/curriculum/printable-resources');
const classId='11111111-1111-4111-8111-111111111111';
const configuration=(days=10)=>sequenceConfiguration.parse({classId,terms:[{name:'Flexible term',days,revisionDays:1,assessmentDays:1,bufferDays:1}],periodsPerDay:3,minutesPerPeriod:25});
const mapping=[{classId,categoryCode:'LKG',subjectCode:'MATH'}];
test('instructional sequence uses reserve days and prerequisites without calendar dates',()=>{
 const c=sampleCurriculum(),subject=c.categories[0].domains.find(d=>d.code==='MATHEMATICS').subjects[0],first=subject.units[0].topics[0],next=structuredClone(first);next.code='NEXT';next.competencies[0].code='NEXT_COMP';next.prerequisiteCompetencies=[first.competencies[0].code];subject.units[0].topics=[next,first];
 const days=buildInstructionalSequence(c,configuration(),mapping),firstDays=days.flatMap((d,i)=>d.tasks.filter(t=>t.topicCode===first.code).map(()=>i)),nextDays=days.flatMap((d,i)=>d.tasks.filter(t=>t.topicCode==='NEXT').map(()=>i));
 assert.ok(Math.max(...firstDays)<Math.min(...nextDays));assert.deepEqual(days.slice(-3).map(d=>d.kind),['REVISION','ASSESSMENT','BUFFER']);assert.ok(days.every(d=>!('date'in d)));assert.equal(days.flatMap(d=>d.tasks).length,4);
});
test('insufficient teaching capacity fails instead of returning a partial plan',()=>assert.throws(()=>buildInstructionalSequence(sampleCurriculum(),configuration(4),mapping),/Insufficient/));
test('invalid reserves, empty terms and unknown class are rejected',()=>{assert.throws(()=>configuration(3),/teaching day/);assert.throws(()=>buildInstructionalSequence(sampleCurriculum(),configuration(),[]),/No curriculum/);});
test('carry forward preserves task identities and does not mutate completed history',()=>{const old={id:'old',topicCode:'T1'},next={id:'next',topicCode:'T2'},history=[{carryForward:[old]}];assert.deepEqual(currentTasks([{tasks:[]},{tasks:[next]}],1,history),[old,next]);assert.equal(history[0].carryForward.length,1);});
test('exact flashcards render all ten quantities with 55 circles',()=>{const html=renderNumberFlashcards(1,10);assert.equal((html.match(/class="number"/g)||[]).length,10);assert.equal((html.match(/<circle /g)||[]).length,55);assert.ok(html.includes('>10</div>'));assert.throws(()=>quantitySvg(21),/Invalid quantity/);});
test('printable content escapes teacher text and includes CSP and A4 page rules',()=>{const html=renderWorksheet({title:'<script>alert(1)</script>',instructions:'Count & compare',kind:'COUNTING',items:[{label:'Three',quantity:3,answer:'3'}],parentGuide:'Adult support'});assert.ok(!html.includes('<script>'));assert.ok(html.includes('&lt;script&gt;'));assert.ok(html.includes('size:A4'));assert.ok(html.includes("default-src 'none'"));assert.equal((html.match(/<circle /g)||[]).length,3);});
