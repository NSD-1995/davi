import { BadRequestException } from '@nestjs/common';
import { z } from 'zod';
import { educationalTypes,studioMetadata } from './studio.schemas';
export const code=z.string().regex(/^[A-Za-z0-9_-]{1,60}$/);
const label=z.string().trim().min(1).max(300),text=z.string().trim().min(1).max(12000);
const labels=z.array(label).max(40);
export const ageSchema=z.object({minMonths:z.number().int().min(12).max(240),maxMonths:z.number().int().min(12).max(240)}).strict().refine(a=>a.minMonths<a.maxMonths,'Age range must increase.');
export const referenceSchema=z.object({code,label,kind:z.enum(['FRAMEWORK','MONTESSORI_PRINCIPLE','SCHOOL_DOCUMENT','ORIGINAL']),url:z.string().url().max(2000).refine(v=>/^https?:\/\//i.test(v),'Source URLs must use HTTP or HTTPS.').optional(),documentId:z.string().uuid().optional(),notes:z.string().max(3000).default('')}).strict();
export const competencySchema=z.object({code,label,objectives:z.array(label).min(1).max(30),outcomes:z.array(label).min(1).max(30),observationCriteria:z.array(label).min(1).max(30)}).strict();
export const resourceKinds=[...educationalTypes,'LESSON_TEMPLATE','ACTIVITY','WORKSHEET','FLASHCARDS','RHYME','STORY','MATERIAL_INSTRUCTIONS','REFERENCE','PARENT_ACTIVITY','ASSESSMENT_TEMPLATE','IMAGE','AUDIO','VIDEO','VIDEO_SCRIPT','STORYBOARD','PARENT_GUIDE','OBSERVATION_CHECKLIST'] as const;
export const topicSchema=z.object({code,title:label,description:text,ageRange:ageSchema.optional(),prerequisiteCompetencies:z.array(code).max(30),progressionLevel:z.number().int().min(1).max(6),subtopics:labels,competencies:z.array(competencySchema).max(20),suggestedMinutes:z.number().int().min(0).max(180),suggestedPeriods:z.number().int().min(0).max(60),materials:labels,methodology:code,activities:z.array(text).max(20),independentPractice:z.string().max(12000),homeActivities:z.array(text).max(10),assessmentMethods:z.array(label).max(20),observationGuidelines:z.string().max(12000),safetyInstructions:z.array(text).max(20),sourceReferences:z.array(code).min(1).max(20),sourcePage:z.number().int().positive().optional(),sourceLine:z.number().int().positive().optional(),sourceOrigin:z.enum(['EXTRACTED','ADMIN_ADDITION']).optional(),additionReason:z.string().max(1000).optional(),sourceEvidence:z.string().min(1).max(2000).optional(),resources:z.array(z.object({type:z.enum(resourceKinds),title:label,body:text}).strict()).max(20)}).strict();
export const unitSchema=z.object({code,title:label,topics:z.array(topicSchema).max(60)}).strict();
export const subjectSchema=z.object({code,label,optional:z.boolean(),language:label,units:z.array(unitSchema).max(40)}).strict();
export const domainSchema=z.object({code,label,subjects:z.array(subjectSchema).min(1).max(20)}).strict();
export const categorySchema=z.object({code,label,ageRange:ageSchema,mixedAge:z.boolean(),domains:z.array(domainSchema).max(20)}).strict();
export const contentSchema=z.object({title:label,schoolTypes:labels,methodologies:z.array(z.object({code,label,description:text}).strict()).min(1).max(20),methodology:code,languages:z.array(label).min(1).max(20),categories:z.array(categorySchema).min(1).max(20),references:z.array(referenceSchema).min(1).max(40),warnings:z.array(label).max(40),disclaimer:text,studio:studioMetadata.optional()}).strict().superRefine((v,ctx)=>{
  const unique=(items:{code:string}[],name:string)=>{if(new Set(items.map(i=>i.code)).size!==items.length)ctx.addIssue({code:'custom',message:`${name} codes must be unique.`});};
  unique(v.categories,'Category');unique(v.methodologies,'Methodology');unique(v.references,'Reference');
  if(!v.methodologies.some(m=>m.code===v.methodology))ctx.addIssue({code:'custom',message:'Select a configured methodology.'});
  const topics=v.categories.flatMap(c=>c.domains.flatMap(d=>d.subjects.flatMap(s=>s.units.flatMap(u=>u.topics))));
  unique(topics,'Topic');const competencies=topics.flatMap(t=>t.competencies);unique(competencies,'Competency');
  if(topics.length>1000)ctx.addIssue({code:'custom',message:'Maximum 1000 topics per version.'});
  for(const c of v.categories){unique(c.domains,'Domain');unique(c.domains.flatMap(d=>d.subjects),'Subject');for(const d of c.domains)for(const s of d.subjects)unique(s.units,'Unit');}
  const owners=new Map(topics.flatMap(t=>t.competencies.map(c=>[c.code,t] as const))),colors=new Map<string,number>();
  const visit=(t:typeof topics[number]):boolean=>{if(colors.get(t.code)===1)return true;if(colors.get(t.code)===2)return false;colors.set(t.code,1);for(const c of t.prerequisiteCompetencies){const parent=owners.get(c);if(parent&&visit(parent))return true;}colors.set(t.code,2);return false;};
  if(topics.some(t=>visit(t)))ctx.addIssue({code:'custom',message:'Competency prerequisites cannot form cycles.'});
  for(const t of topics){if(t.prerequisiteCompetencies.some(c=>!owners.has(c)))ctx.addIssue({code:'custom',message:`Unknown prerequisite for ${t.code}.`});if(!v.methodologies.some(m=>m.code===t.methodology)||t.sourceReferences.some(r=>!v.references.some(x=>x.code===r)))ctx.addIssue({code:'custom',message:`Unknown methodology/reference for ${t.code}.`});}

});
export type CurriculumContent=z.infer<typeof contentSchema>;
export function parse<T>(schema:z.ZodType<T,any,any>,value:unknown):T{const r=schema.safeParse(value);if(!r.success)throw new BadRequestException(r.error.issues.slice(0,15).map(i=>`${i.path.join('.')}: ${i.message}`).join('; '));return r.data;}
export function publishable(value:unknown){const c=parse(contentSchema,value);if(c.categories.some(a=>!a.domains.length||a.domains.some(d=>d.subjects.some(s=>!s.units.length||s.units.some(u=>!u.topics.length)))))throw new BadRequestException('Every category needs reviewed subjects, units and topics before approval.');return c;}
export function flatten(content:CurriculumContent){return content.categories.flatMap(category=>category.domains.flatMap(domain=>domain.subjects.flatMap(subject=>subject.units.flatMap(unit=>unit.topics.map(topic=>({category,domain,subject,unit,topic}))))));}
export const revisionSchema=z.object({revision:z.number().int().positive()}).strict();
export const mappingSchema=z.object({categoryCode:code,subjectCode:code,classId:z.string().uuid(),sectionId:z.string().uuid(),subjectId:z.string().uuid(),termId:z.string().uuid()}).strict();
export const adoptionSchema=z.object({name:label,academicYearId:z.string().uuid(),sourceType:z.enum(['SCHOOL_OWNED','DAVI_STANDARD','HYBRID']),versionId:z.string().uuid().optional(),content:contentSchema.optional(),mappings:z.array(mappingSchema).min(1).max(100)}).strict();
export const resourceOutputSchema=z.object({title:label,type:z.enum(resourceKinds),body:z.string().trim().min(1).max(30000),competencyCodes:z.array(code).max(30)}).strict();
export const observationSchema=z.object({enrollmentId:z.string().uuid(),competencyCode:code,observedOn:z.string().regex(/^\d{4}-\d{2}-\d{2}$/),progression:z.enum(['NOT_INTRODUCED','INTRODUCED','PRACTICING','DEVELOPING','INDEPENDENT','MASTERED']),engagement:label,independence:label,comments:z.string().max(4000),support:z.string().max(4000),nextActivity:z.string().max(4000),requestKey:z.string().uuid()}).strict();
