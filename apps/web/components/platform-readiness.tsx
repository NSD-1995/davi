'use client';
import { ArrowRight, Check, CircleAlert, ListChecks } from 'lucide-react';

export function ReadinessBadge({readiness}:{readiness:any}) {
 if(!readiness)return <span className="muted">Not assessed</span>;
 return <span className={'readiness-badge '+readiness.status.toLowerCase()}>{readiness.status==='READY'?'Ready':readiness.status==='BLOCKED'?'Access blocked':'Setup needed'}<small>{readiness.completed}/{readiness.total}</small></span>;
}

export function SchoolReadinessPanel({readiness,onManage}:{readiness:any;onManage:()=>void}) {
 if(!readiness)return null;
 return <section className="card school-readiness" aria-labelledby="readiness-title"><div className="card-heading"><div><span className="platform-eyebrow">SCHOOL LAUNCH</span><h2 id="readiness-title">Setup readiness</h2><p>Follow the checklist to prepare this school for use. School-owned tasks are completed by its administrator.</p></div><ReadinessBadge readiness={readiness}/></div><div className="readiness-progress"><progress aria-label="School setup completion" max={readiness.total} value={readiness.completed}/><strong>{readiness.percent}%</strong></div>{readiness.nextStep?<div className="readiness-next"><CircleAlert size={20}/><div><strong>Next: {readiness.nextStep.label}</strong><p>{readiness.nextStep.detail}</p></div></div>:<div className="readiness-next complete"><Check size={20}/><div><strong>All launch checks completed</strong><p>These checks confirm setup records, not educational quality or provider delivery.</p></div></div>}<ol className="readiness-checklist">{readiness.steps.map((step:any,i:number)=><li key={step.id} data-complete={step.complete}><span className="readiness-step-icon">{step.complete?<Check size={15}/>:i+1}</span><div><strong>{step.label}</strong><small>{step.complete?'Completed':step.detail}</small><span className="readiness-owner">{step.owner}</span></div>{!step.complete&&(step.href.includes('#')?<button className="text-button" onClick={onManage}>{step.action}<ArrowRight size={14}/></button>:<a className="text-button" href={step.href}>{step.action}<ArrowRight size={14}/></a>)}</li>)}</ol><p className="readiness-footnote"><ListChecks size={14}/>Read-only checks update when school records change. No access restrictions are bypassed.</p></section>;
}

export function SchoolLaunchQueue({schools}:{schools:any[]}) {
 const pending=schools.filter(s=>s.readiness&&s.readiness.status!=='READY');
 return <section className="card"><div className="card-heading"><div><h2>School launch checklist</h2><p>Next steps for your recently created schools.</p></div><a className="text-button" href="/davi/schools">View schools<ArrowRight size={14}/></a></div>{pending.length?<div className="launch-queue">{pending.slice(0,5).map(s=><a href={'/davi/schools/'+s.id} key={s.id}><span><strong>{s.name}</strong><small>{s.readiness.nextStep?.label||'Review setup'}<span> / {s.readiness.nextStep?.owner}</span></small></span><ReadinessBadge readiness={s.readiness}/><ArrowRight size={16}/></a>)}</div>:<p className="platform-quiet">{schools.length?'Recent schools have completed their launch checks.':'Create a school to start its launch checklist.'}</p>}</section>;
}
