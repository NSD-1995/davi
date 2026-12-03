import { z } from 'zod';
export const styleIds=['LANGUAGE_STORYBOOK','MATHEMATICS_VISUAL','PRACTICAL_LIFE_GUIDE','SENSORIAL_EXPLORATION','WORLD_DISCOVERY','REGIONAL_LANGUAGE_STORYBOOK','CREATIVE_EXPRESSION','SOCIAL_EMOTIONAL','CUSTOM_EDUCATIONAL'] as const;
export const pageTemplates=['ILLUSTRATED_CONCEPT','VOCABULARY','CONVERSATION','PICTURE_STORY','COUNTING','SHAPES','COMPARISON','STEP_SEQUENCE','NATURE_DISCOVERY','CREATIVE_ACTIVITY','REGIONAL_LANGUAGE','TEACHER_GUIDANCE','ASSESSMENT'] as const;
export interface SubjectBookStyle {id:typeof styleIds[number];version:number;primary:string;secondary:string;accent:string;templates:readonly string[];illustration:string;density:'sparse'|'moderate';activity:string;typography:{child:number;teacher:number};imagePlacement:'hero'|'comparison'|'sequence';header:string;footer:string;ageRules:string;}
const style=(id:SubjectBookStyle['id'],primary:string,secondary:string,accent:string,templates:string[],illustration:string,activity:string):SubjectBookStyle=>({id,version:1,primary,secondary,accent,templates,illustration,density:'sparse',activity,typography:{child:18,teacher:12},imagePlacement:id==='SENSORIAL_EXPLORATION'?'comparison':id==='PRACTICAL_LIFE_GUIDE'?'sequence':'hero',header:'DAVI Early Learning Series',footer:'DAVI ? edition ? page',ageRules:'Under 36 months: pictures, oral interaction and supervised practical play; no mandatory writing.'});
export const subjectBookStyles:Record<SubjectBookStyle['id'],SubjectBookStyle>={
 LANGUAGE_STORYBOOK:style('LANGUAGE_STORYBOOK','#245F9B','#EEF5FC','#F4C552',['VOCABULARY','CONVERSATION','PICTURE_STORY'],'soft storybook; recurring inclusive preschool characters','Listen, point and speak'),
 MATHEMATICS_VISUAL:style('MATHEMATICS_VISUAL','#494AA0','#F1F0FC','#E9B742',['COUNTING','SHAPES','COMPARISON'],'clean exact mathematical objects; render quantities deterministically','Count, match and sort'),
 PRACTICAL_LIFE_GUIDE:style('PRACTICAL_LIFE_GUIDE','#08776F','#EDF7F1','#A6C78B',['STEP_SEQUENCE'],'step-by-step instructional illustration of real everyday objects','Explore with adult supervision'),
 SENSORIAL_EXPLORATION:style('SENSORIAL_EXPLORATION','#7B4798','#F6EFF9','#D6AC36',['COMPARISON','SHAPES'],'large uncluttered objects side by side','Compare with real sensory materials'),
 WORLD_DISCOVERY:style('WORLD_DISCOVERY','#397349','#F0F7EF','#A5784C',['NATURE_DISCOVERY'],'child-friendly accurate nature discovery illustration','Look, notice and explore'),
 REGIONAL_LANGUAGE_STORYBOOK:style('REGIONAL_LANGUAGE_STORYBOOK','#A34432','#FFF3E7','#DFAF37',['REGIONAL_LANGUAGE','VOCABULARY','PICTURE_STORY'],'culturally appropriate picture vocabulary; no embedded text','Listen and name in your home language'),
 CREATIVE_EXPRESSION:style('CREATIVE_EXPRESSION','#B64E42','#FFF0ED','#D49E31',['CREATIVE_ACTIVITY'],'playful supervised art and movement demonstration','Play, create and move'),
 SOCIAL_EMOTIONAL:style('SOCIAL_EMOTIONAL','#9A4D76','#FAF0F6','#A68ABE',['CONVERSATION','PICTURE_STORY'],'warm inclusive characters and supportive everyday situations','Notice feelings and ask for help'),
 CUSTOM_EDUCATIONAL:style('CUSTOM_EDUCATIONAL','#123E50','#F0F5F6','#08776F',['ILLUSTRATED_CONCEPT'],'clear age-appropriate educational illustration','Observe, explore and discuss'),
};
/** Stable codes/domain metadata first; labels provide compatibility for imported curricula. */
export function subjectStyle(subject:{code:string;label:string;language?:string},domain:{code:string;label:string},override?:string):SubjectBookStyle{
 if(override&&styleIds.includes(override as any))return subjectBookStyles[override as SubjectBookStyle['id']];
 const key=`${subject.code} ${domain.code} ${subject.label} ${domain.label}`.toLowerCase();
 const rules:Array<[RegExp,SubjectBookStyle['id']]>=[[/tamil|regional|home.language|\btam\b|தமிழ்/,'REGIONAL_LANGUAGE_STORYBOOK'],[/math|numeracy|number/,'MATHEMATICS_VISUAL'],[/practical|care.of.self|care.of.environment/,'PRACTICAL_LIFE_GUIDE'],[/sensorial|sensory/,'SENSORIAL_EXPLORATION'],[/environment|culture|world|\bevs\b/,'WORLD_DISCOVERY'],[/social|emotional/,'SOCIAL_EMOTIONAL'],[/arts|music|movement|creative/,'CREATIVE_EXPRESSION'],[/english|language|literacy/,'LANGUAGE_STORYBOOK']];
 return subjectBookStyles[rules.find(([pattern])=>pattern.test(key))?.[1]||'CUSTOM_EDUCATIONAL'];
}
const prose=z.string().trim().min(1).max(500);
export const semanticBlock=z.object({id:z.string().regex(/^[A-Za-z0-9_-]{1,80}$/),type:z.enum(['PARAGRAPH','VOCABULARY','DIALOGUE','COUNTING','SHAPES','COMPARISON','STEP_SEQUENCE','ACTIVITY','TEACHER_NOTE','OBJECTIVE','ASSESSMENT','SUMMARY']),title:z.string().max(120),text:z.string().max(800),items:z.array(prose).max(6)}).strict();
export const topicBookPlan=z.object({pageTitle:z.string().trim().min(1).max(160).optional(),styleId:z.enum(styleIds),template:z.enum(pageTemplates),blocks:z.array(semanticBlock).min(1).max(6),illustration:z.object({useful:z.boolean(),purpose:z.string().max(200),scene:z.string().max(600),objects:z.array(prose).max(8),action:z.string().max(200),alt:z.string().max(300),negativeConstraints:z.array(prose).max(5)}).strict()}).strict();
