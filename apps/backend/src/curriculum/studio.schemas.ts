import { z } from 'zod';
import { topicBookPlan } from './subject-book-styles';
export const educationalTypes=['EDUCATIONAL_TEXT','STUDENT_CONTENT','LEARNING_OBJECTIVES','TEACHING_INSTRUCTIONS','LESSON_PLAN','CLASSROOM_ACTIVITY','PRACTICAL_ACTIVITY','EDUCATIONAL_STORY','ORIGINAL_RHYME','PRONUNCIATION','ASSESSMENT_QUESTIONS','HOME_ACTIVITY','PARENT_GUIDANCE','BOOK_CONTENT','TEACHER_GUIDE','COMPETENCY_CHECKLIST'] as const;
const line=z.string().trim().min(1).max(2000),lines=z.array(line).max(20);
const optionalText=z.string().max(2000).default(''),optionalLines=lines.default([]);
export const educationalPackage=z.object({schemaVersion:z.literal(1),bookPlan:topicBookPlan.optional(),learningObjectives:optionalLines,conceptExplanation:optionalText,studentContent:optionalText,teacherContent:optionalText,materials:optionalLines,teachingMethods:optionalLines,presentationInstructions:optionalLines,activities:optionalLines,practicalExamples:optionalLines,assessmentCriteria:optionalLines,observationCriteria:optionalLines,parentGuidance:optionalLines,safety:optionalLines,bookBlocks:optionalLines,recommendedResources:z.array(z.enum([...educationalTypes,'IMAGE','DIAGRAM','AUDIO','WORKSHEET','NUMBER_FLASHCARDS'])).max(8).default([])}).strict();
export function packageForType(type:string){
 const requiredLines=lines.min(1),fields:Record<string,z.ZodTypeAny>={safety:requiredLines};
 if(['EDUCATIONAL_TEXT','BOOK_CONTENT'].includes(type)){fields.conceptExplanation=line;fields.studentContent=line;fields.bookBlocks=requiredLines;}
 else if(type==='STUDENT_CONTENT')fields.studentContent=line;
 else if(type==='LEARNING_OBJECTIVES')fields.learningObjectives=requiredLines;
 else if(['TEACHER_GUIDE','TEACHING_INSTRUCTIONS','LESSON_PLAN'].includes(type)){fields.teacherContent=line;fields.teachingMethods=requiredLines;fields.presentationInstructions=requiredLines;}
 else if(['CLASSROOM_ACTIVITY','PRACTICAL_ACTIVITY','HOME_ACTIVITY'].includes(type))fields.activities=requiredLines;
 else if(['EDUCATIONAL_STORY','ORIGINAL_RHYME','PRONUNCIATION'].includes(type))fields.studentContent=line;
 else if(['ASSESSMENT_QUESTIONS','COMPETENCY_CHECKLIST'].includes(type)){fields.assessmentCriteria=requiredLines;fields.observationCriteria=requiredLines;}
 else if(type==='PARENT_GUIDANCE')fields.parentGuidance=requiredLines;
 return educationalPackage.extend(fields);
}
export const bookTypes=['CURRICULUM_INDEX','STUDENT_LEARNING','STUDENT_ACTIVITY','TEACHER_HANDBOOK','ASSESSMENT_GUIDE'] as const;
export const bookManifest=z.object({schemaVersion:z.literal(1),versionId:z.string().uuid(),bookType:z.enum(bookTypes),title:z.string().trim().min(1).max(160).optional(),language:z.string().max(50).optional(),styleVersions:z.record(z.string(),z.object({id:z.string(),version:z.number().int(),templateVersion:z.number().int()}).strict()).optional(),scope:z.enum(['ANNUAL','SELECTION']).optional(),omissions:z.array(z.string().max(500)).max(2000).optional(),inclusions:z.object({illustrations:z.boolean(),activities:z.boolean(),audio:z.boolean(),video:z.boolean()}).strict().optional(),size:z.enum(['A4','A5']),edition:z.string().trim().min(1).max(80),topicCodes:z.array(z.string().regex(/^[A-Za-z0-9_-]{1,60}$/)).min(1).max(1000),resources:z.array(z.object({id:z.string().uuid(),revision:z.number().int().positive(),hash:z.string().regex(/^[a-f0-9]{64}$/),media:z.array(z.object({id:z.string().uuid(),fingerprint:z.string()}).strict()).default([])}).strict()).max(30000),missing:z.array(z.object({topicCode:z.string(),title:z.string(),type:z.string()}).strict()).max(30000)}).strict();
export type BookManifest=z.infer<typeof bookManifest>;
export const studioMetadata=z.object({academicDuration:z.string().trim().min(1).max(120),sourceId:z.string().uuid().optional(),indexGenerationId:z.string().uuid().optional(),warnings:z.array(z.string().max(500)).max(1000).default([]),resolvedWarnings:z.array(z.number().int().min(0)).max(1000).default([]),requiredTypes:z.array(z.string().min(1).max(60)).min(1).max(30).default(['EDUCATIONAL_TEXT']),excludedSourceLines:z.array(z.object({line:z.number().int(),text:z.string().max(12000),reason:z.string().max(300)}).strict()).max(2000).default([])}).strict();
export const indexAssignments=z.object({items:z.array(z.object({lineId:z.number().int().positive(),classCode:z.string().max(60),classLabel:z.string().min(1).max(300),subject:z.string().min(1).max(300),unit:z.string().min(1).max(300),kind:z.enum(['TOPIC','SUBTOPIC','HEADING','METADATA']),parentLineId:z.number().int().min(0),uncertain:z.boolean()}).strict()).min(1).max(40)}).strict();
/** Keep paragraph wrapping out of the academic hierarchy; every source segment is accounted for. */
export function sourceSegments(source:string):string[]{
 const paragraphs=source.replace(/\r/g,'').split(/\n[ \t]*\n/).map(p=>p.trim()).filter(Boolean);
 const parts=paragraphs.length>1?paragraphs.map(p=>p.replace(/\s*\n\s*/g,' ')):source.split('\n');
 return parts.flatMap(p=>p.split(';')).map(p=>p.trim()).filter(Boolean);
}
export function sourceSections(source:string){
 const paragraphs=source.replace(/\r/g,'').split(/\n[ \t]*\n/).map(p=>p.trim()).filter(Boolean),hasParagraphs=paragraphs.length>1;
 const groups=hasParagraphs?paragraphs:source.split('\n').filter(p=>p.trim());
 let subjectHint='',unitHint='';const result:Array<{lineId:number;text:string;heading:boolean;metadata:boolean;subjectHint:string;unitHint:string}>=[];
 for(const group of groups){const text=group.replace(/\s*\n\s*/g,' ').trim(),parts=text.split(';').map(s=>s.trim()).filter(Boolean),metadata=/\bDAVI\b|\bannual syllabus\b|\bcurriculum title\b|^(?:playgroup|play school|pre[- ]?kg|lkg|ukg)$|^(?:class|grade)\s*[:\d]/i.test(text);
  const heading=parts.length===1&&text.length<100&&!text.includes(':')&&(hasParagraphs||/^(?:subject|unit|theme|term|month|week|learning area)\b/i.test(text));
  const unit=/^(?:unit|theme|term|month|week)\b/i.test(text)||/^(?:January|February|March|April|May|June|July|August|September|October|November|December)\b/i.test(text);if(unit)unitHint=text;const explicit=/^(?:subject|learning area)\s*:/i.test(text);if((heading||explicit)&&!metadata&&!unit){unitHint='';subjectHint=text.replace(/^(?:subject|learning area)\s*:\s*/i,'');}
  for(const part of parts)result.push({lineId:result.length+1,text:part,heading:heading||explicit||/^(?:unit|theme|term|month|week)\s*(?:\d|:)/i.test(part),metadata,subjectHint,unitHint});
 }
 return result;
}
