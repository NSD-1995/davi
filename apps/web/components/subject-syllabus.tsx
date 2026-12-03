'use client';
import { useState } from 'react';
import { Field } from './ui';

export function syllabusSubjects(content:any){return (content?.categories||[]).flatMap((category:any)=>category.domains.flatMap((domain:any)=>domain.subjects.map((subject:any)=>({key:[category.code,domain.code,subject.code].join(':'),category,domain,subject}))));}
function Lines({label,items}:{label:string;items?:string[]}){return items?.length?<section className="cs-syllabus-lines"><h5>{label}</h5><ul>{items.map((item,i)=><li key={i}>{item}</li>)}</ul></section>:null;}

export function SubjectSyllabus({content,search=''}:{content:any;search?:string}){
 const [selected,setSelected]=useState(''),subjects=syllabusSubjects(content),q=search.trim().toLocaleLowerCase();
 const visible=subjects.filter((s:any)=>!selected||selected===s.key).map((s:any)=>({...s,units:s.subject.units.map((u:any)=>({...u,topics:u.topics.filter((t:any)=>!q||JSON.stringify([s.category.label,s.domain.label,s.subject.label,u.title,t]).toLocaleLowerCase().includes(q))})).filter((u:any)=>!q||u.topics.length)})).filter((s:any)=>!q||s.units.length);
 const allTopics=subjects.flatMap((s:any)=>s.subject.units.flatMap((u:any)=>u.topics)),units=subjects.reduce((n:number,s:any)=>n+s.subject.units.length,0);
 return <section className="cs-subject-syllabus" aria-label="Entire syllabus by subject">
  <header className="card cs-syllabus-summary"><div><h2>Curriculum summary</h2><p>Browse learning areas, units and topics from the saved syllabus.</p><p><strong>{subjects.length} subjects · {units} units · {allTopics.length} topics · {allTopics.reduce((n:number,t:any)=>n+t.competencies.length,0)} competencies</strong></p></div><Field label="Show subject"><select value={selected} onChange={e=>setSelected(e.target.value)}><option value="">All subjects</option>{subjects.map((s:any)=><option key={s.key} value={s.key}>{s.subject.label} · {s.domain.label}{content.categories.length>1?' · '+s.category.label:''}</option>)}</select></Field></header>
  {content.disclaimer&&<p className="muted">{content.disclaimer}</p>}{content.warnings?.map((w:string,i:number)=><p className="muted" key={i}>{w}</p>)}
  {!subjects.length&&<section className="card"><p>No subjects have been added yet. Upload a prepared source syllabus to begin.</p></section>}
  {!!subjects.length&&!visible.length&&<p role="status" className="card">No subjects or topics match your search. Clear the search or choose All subjects.</p>}
  <div className="cs-reading-layout"><nav className="cs-subject-nav" aria-label="Subject navigation"><button className={!selected?'active':''} onClick={()=>setSelected('')}>All learning areas</button>{subjects.map((s:any)=><button className={selected===s.key?'active':''} key={s.key} onClick={()=>setSelected(s.key)}>{s.subject.label}</button>)}</nav><div>
  {visible.map((s:any)=><article className="card cs-syllabus-subject" key={s.key}><header><span className="cs-eyebrow">{s.category.label} / {s.domain.label}</span><h3>{s.subject.label}</h3><p>{s.subject.language}{s.subject.optional?' · Optional subject':''} · {s.units.length} units · {s.units.reduce((n:number,u:any)=>n+u.topics.length,0)} topics</p></header>
   {!s.subject.units.length&&<p>No units or topics saved for this subject yet.</p>}
   {s.units.map((u:any,i:number)=><section className="cs-syllabus-unit" key={u.code}><h4>Unit {i+1}: {u.title}</h4>{!u.topics.length&&<p>No topics saved in this unit yet.</p>}{u.topics.map((t:any,n:number)=><section className="cs-syllabus-topic" key={t.code}><div className="cs-syllabus-topic-heading"><h4>{n+1}. {t.title}</h4>{!!t.suggestedMinutes&&<span className="badge">{t.suggestedPeriods} teaching periods · {t.suggestedMinutes} minutes</span>}</div><p>{t.description}</p><Lines label="Subtopics" items={t.subtopics}/>
    <div className="cs-syllabus-columns"><section>{!!t.competencies.length&&<h5>Learning objectives and competencies</h5>}{t.competencies.map((c:any)=><section key={c.code} className="cs-syllabus-competency"><strong>{c.label}</strong><Lines label="Objectives" items={c.objectives}/><Lines label="Expected outcomes" items={c.outcomes}/><Lines label="What the teacher observes" items={c.observationCriteria}/></section>)}</section><section><Lines label="Materials" items={t.materials}/><Lines label="Classroom activities" items={t.activities}/>{t.independentPractice&&<><h5>Independent practice</h5><p>{t.independentPractice}</p></>}<Lines label="Assessment methods" items={t.assessmentMethods}/>{t.observationGuidelines&&<><h5>Observation guidance</h5><p>{t.observationGuidelines}</p></>}<Lines label="Safety instructions" items={t.safetyInstructions}/><Lines label="Optional home activities" items={t.homeActivities}/></section></div>
    <p className="muted">Teaching approach: {content.methodologies?.find((m:any)=>m.code===t.methodology)?.label||t.methodology} ·{t.ageRange?` · Suggested age ${t.ageRange.minMonths/12}–${t.ageRange.maxMonths/12} years`:''}</p>
    {!!t.prerequisiteCompetencies?.length&&<p><strong>Prior learning:</strong> {t.prerequisiteCompetencies.map((code:string)=>allTopics.flatMap((topic:any)=>topic.competencies).find((c:any)=>c.code===code)?.label||code).join('; ')}</p>}
    {t.sourceEvidence&&<section><h5>Source evidence</h5><blockquote>{t.sourceEvidence}</blockquote></section>}
    {!!t.sourceReferences?.length&&<p className="muted">Sources: {t.sourceReferences.map((code:string)=>content.references?.find((r:any)=>r.code===code)?.label||code).join('; ')}</p>}
    {t.resources?.map((r:any,i:number)=><section key={i}><h5>{r.title}</h5><p style={{whiteSpace:'pre-wrap'}}>{r.body}</p></section>)}
   </section>)}</section>)}
  </article>)}
 </div></div></section>;
}
