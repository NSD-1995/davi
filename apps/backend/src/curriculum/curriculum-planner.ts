// Adapter to the existing planner: topologically order local topic prerequisites.
export function plannerCurriculum(input:any){
 const topics=input.subject.units.flatMap((u:any)=>u.topics.map((t:any)=>({...t,unitTitle:u.title}))),owners=new Map<string,any>();
 for(const t of topics)for(const c of t.competencies)owners.set(c.code,t);
 const sorted:any[]=[],seen=new Set<string>(),active=new Set<string>();
 function visit(t:any){if(seen.has(t.code))return;if(active.has(t.code))throw new Error('Curriculum prerequisite cycle.');active.add(t.code);for(const c of t.prerequisiteCompetencies){const prior=owners.get(c);if(prior)visit(prior);}active.delete(t.code);seen.add(t.code);sorted.push(t);}
 for(const t of topics)visit(t);
 return {language:input.subject.language,metadata:{methodology:input.content.methodology,domain:input.domain.label,ageRange:input.category.ageRange,mixedAge:input.category.mixedAge},units:[{title:input.subject.label,termId:input.termId,lessons:sorted.map(t=>({title:t.unitTitle,topics:[{code:t.code,title:t.title,subtopics:t.subtopics,outcomes:t.competencies.flatMap((c:any)=>c.outcomes),learningObjectives:t.competencies.flatMap((c:any)=>c.objectives),competencies:t.competencies.map((c:any)=>c.label),prerequisites:[...new Set<string>(t.prerequisiteCompetencies.flatMap((c:string)=>owners.has(c)?[owners.get(c).code]:[]))],periods:t.suggestedPeriods}]}))}]};
}
