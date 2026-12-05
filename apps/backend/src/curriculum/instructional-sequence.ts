import { z } from 'zod';
import { contentSchema, flatten } from './curriculum.dto';
import { createHash } from 'crypto';

export const sequenceConfiguration = z.object({
 classId:z.string().uuid(),
 terms:z.array(z.object({name:z.string().trim().min(1).max(100),days:z.number().int().min(1).max(250),revisionDays:z.number().int().min(0).max(50),assessmentDays:z.number().int().min(0).max(50),bufferDays:z.number().int().min(0).max(50)}).strict()).min(1).max(12),
 periodsPerDay:z.number().int().min(1).max(12), minutesPerPeriod:z.number().int().min(5).max(120),
 subjectDailyLimits:z.record(z.string(), z.number().int().min(1).max(12)).default({}),
}).strict().superRefine((c,ctx)=>{if(c.terms.some(t=>t.revisionDays+t.assessmentDays+t.bufferDays>=t.days))ctx.addIssue({code:'custom',message:'Each term needs at least one teaching day after reserves.'});if(c.terms.reduce((n,t)=>n+t.days,0)>750)ctx.addIssue({code:'custom',message:'Maximum 750 instructional days.'});});
export type SequenceConfiguration=z.infer<typeof sequenceConfiguration>;
export function fingerprint(value:unknown){return createHash('sha256').update(JSON.stringify(value)).digest('hex');}
export interface InstructionalTask {id:string;topicCode:string;subjectCode:string;title:string;objectives:string[];minutes:number;occurrence:number;}
export interface InstructionalDay {term:string;number:number;kind:string;tasks:InstructionalTask[];}

// No dates enter this allocator. Completion of a presentation never implies child mastery.
export function buildInstructionalSequence(raw:unknown,config:SequenceConfiguration,mappings:any[]):InstructionalDay[]{
 const content=contentSchema.parse(raw),entries=flatten(content).filter(e=>mappings.some(m=>m.classId===config.classId&&m.categoryCode===e.category.code&&m.subjectCode===e.subject.code));
 if(!entries.length)throw new Error('No curriculum topics are mapped to this class.');
 const owners=new Map(entries.flatMap(e=>e.topic.competencies.map(c=>[c.code,e] as const))),ordered:typeof entries=[],seen=new Set<string>();
 const visit=(e:typeof entries[number])=>{if(seen.has(e.topic.code))return;seen.add(e.topic.code);for(const c of e.topic.prerequisiteCompetencies){const dependency=owners.get(c);if(!dependency)throw new Error('A prerequisite belongs to an unmapped subject: '+c);visit(dependency);}ordered.push(e);};entries.forEach(visit);
 const days:InstructionalDay[]=config.terms.flatMap(t=>Array.from({length:t.days},(_,i)=>({term:t.name,number:i+1,kind:i<t.days-t.revisionDays-t.assessmentDays-t.bufferDays?'TEACHING':i<t.days-t.assessmentDays-t.bufferDays?'REVISION':i<t.days-t.bufferDays?'ASSESSMENT':'BUFFER',tasks:[]})));
 const finished=new Map<string,number>();
 for(const e of ordered){let cursor=Math.max(0,...e.topic.prerequisiteCompetencies.map(c=>(finished.get(owners.get(c)!.topic.code)??-1)+1));
  const periods=Math.max(e.topic.suggestedPeriods,Math.ceil(e.topic.suggestedMinutes/config.minutesPerPeriod));
  for(let n=1;n<=periods;n++){
   while(cursor<days.length&&(days[cursor].kind!=='TEACHING'||days[cursor].tasks.length>=config.periodsPerDay||days[cursor].tasks.filter(t=>t.subjectCode===e.subject.code).length>=(config.subjectDailyLimits[e.subject.code]||1)))cursor++;
   if(cursor===days.length)throw new Error('Insufficient instructional capacity. Increase days, subject limits or periods; no partial plan was saved.');
   days[cursor].tasks.push({id:e.topic.code+':'+n,topicCode:e.topic.code,subjectCode:e.subject.code,title:e.topic.title,objectives:e.topic.competencies.flatMap(c=>c.objectives),minutes:config.minutesPerPeriod,occurrence:n});
  }finished.set(e.topic.code,cursor);
 }return days;
}

export function currentTasks(days:InstructionalDay[],dayIndex:number,history:any[]):InstructionalTask[]{
 const carried=history.length?history[history.length-1].carryForward||[]:[];
 return [...carried,...(days[dayIndex]?.tasks||[])].filter((t,i,a)=>a.findIndex(v=>v.id===t.id)===i);
}
