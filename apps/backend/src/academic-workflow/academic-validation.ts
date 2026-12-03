import { BadRequestException } from '@nestjs/common';
export const isPrePrimary=(name:string)=>/play\s*school|pre[\s-]*kg|\blkg\b|\bukg\b|montessori/i.test(name);
export function validateLesson(content:any,minutes:number){
  if(content.timeAllocation?.length&&content.timeAllocation.reduce((n:number,s:any)=>n+s.minutes,0)!==minutes)throw new BadRequestException('Lesson time allocation must equal the available teaching period.');
  if(content.activityDetails?.reduce((n:number,a:any)=>n+a.durationMinutes,0)>minutes)throw new BadRequestException('Activities exceed available teaching time.');
}
export function validatePrePrimaryPaper(content:any,kind:string,className:string){
  if(!isPrePrimary(className))return;
  if(kind==='HOMEWORK'&&(content.questions.length>10||!content.estimatedCompletionMinutes||content.estimatedCompletionMinutes>10||!content.parentInstructions))throw new BadRequestException('Pre-primary homework needs parent instructions, at most 10 short activities and a completion time of 1-10 minutes.');
  if(kind==='ASSESSMENT'&&!content.questions.some((q:any)=>['OBSERVATION','ORAL','PRACTICAL','RECOGNITION'].includes(q.type)))throw new BadRequestException('Pre-primary assessment must include play, oral, recognition or observation evidence.');
}
