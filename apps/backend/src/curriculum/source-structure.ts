import { BadRequestException } from '@nestjs/common';
import { CurriculumContent, contentSchema, parse } from './curriculum.dto';

/** Conservative, deterministic transcription. Headings classify; source lines remain verbatim. */
export function structureSource(text:string, base:CurriculumContent, reference:string):CurriculumContent {
 const content=structuredClone(base),category=content.categories[0];
 category.domains=[];
 let subject:any,unit:any,n=0;
 const area=(title:string)=>{if(category.domains.length>=20)throw new BadRequestException('Too many learning areas; use structured JSON.');const code='AREA_'+(category.domains.length+1);subject={code,label:title,optional:false,language:content.languages[0],units:[]};category.domains.push({code,label:title,subjects:[subject]});unit=undefined;};
 for(const raw of text.split(/\r?\n/)){
  const line=raw.trim();if(!line)continue;
  const heading=line.match(/^(?:#{1,2}\s+|(?:Subject|Learning area|Area)\s*:\s*)(.+)$/i);
  if(heading){area(heading[1]);continue;}
  const chapter=line.match(/^(?:#{3}\s+|Unit\s+(?:\d+\s*[:.\-]?\s*)?)(.+)$/i);
  if(!subject)area('Uploaded syllabus');
  if(chapter){if(subject.units.length>=40)throw new BadRequestException('Too many units; use structured JSON.');unit={code:'UNIT_'+(subject.units.length+1),title:chapter[1],topics:[]};subject.units.push(unit);continue;}
  if(!unit){unit={code:'UNIT_'+(subject.units.length+1),title:'Source content',topics:[]};subject.units.push(unit);}
  if(unit.topics.length>=60){unit={code:'UNIT_'+(subject.units.length+1),title:'Source content (continued)',topics:[]};subject.units.push(unit);}
  if(line.length>12000||subject.units.length>40||++n>1000)throw new BadRequestException('Document exceeds syllabus limits. Divide it into explicit learning areas and units or upload structured JSON.');
  unit.topics.push({code:'TOPIC_'+n,title:line.slice(0,300),description:line,prerequisiteCompetencies:[],progressionLevel:1,subtopics:[],competencies:[],suggestedMinutes:0,suggestedPeriods:0,materials:[],methodology:content.methodology,activities:[],independentPractice:'',homeActivities:[],assessmentMethods:[],observationGuidelines:'',safetyInstructions:[],sourceReferences:[reference],sourceEvidence:line.slice(0,2000),resources:[]});
 }
 if(!n)throw new BadRequestException('No source topics were found. Include content below the headings.');
 content.references.push({code:reference,label:'Uploaded source document',kind:'ORIGINAL',notes:'Verbatim extraction. Heading classification requires educator review.'});
 return parse(contentSchema,content);
}
