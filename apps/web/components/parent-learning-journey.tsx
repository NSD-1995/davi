'use client';
import { useEffect,useState } from 'react';
import { useAuth } from '../lib/auth-context';
export function ParentLearningJourney({enrollmentId}:{enrollmentId:string}){
 const {session}=useAuth(),[data,setData]=useState<any>(null),[error,setError]=useState('');
 useEffect(()=>{let active=true;setData(null);setError('');if(!enrollmentId)return;void fetch((process.env.NEXT_PUBLIC_API_URL||'http://localhost:3001/api/v1')+`/parent/enrollments/${enrollmentId}/learning-journey`,{headers:{Authorization:`Bearer ${session?.token}`}}).then(async r=>{const d=await r.json();if(!r.ok)throw new Error(d.message||'Learning journey could not be loaded.');if(active)setData(d);}).catch((e:Error)=>active&&setError(e.message));return()=>{active=false;};},[enrollmentId,session?.token]);
 if(!enrollmentId)return null;
 return <section className="card" style={{marginTop:20}}><h2>Learning journey</h2>{error&&<p role="alert">{error}</p>}{data&&<><p>{data.note}</p><h3>What we learned in class</h3>{!data.classroom.length&&<p>No instructional days have been closed yet.</p>}{data.classroom.map((t:any,i:number)=><p key={i}><strong>{t.title}</strong> · {t.term}, Day {t.day} · {t.completedOn}</p>)}<h3>Individual learning progression</h3>{!data.individual.length&&<p>Your teacher has not recorded competency observations yet.</p>}{data.individual.map((o:any)=><p key={o.competencyCode}>{o.competencyCode}: {o.progression.replace(/_/g,' ').toLowerCase()} · {o.observedOn.slice(0,10)}</p>)}<h3>Parent learning resources</h3>{data.resources.map((r:any)=><details key={r.id}><summary>{r.title}</summary><p style={{whiteSpace:'pre-wrap'}}>{r.body}</p></details>)}</>}</section>;
}
