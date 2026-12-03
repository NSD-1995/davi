import { BadRequestException, ConflictException, ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import { z } from 'zod';
import { CurriculumService } from './curriculum.service';
import { CurriculumResourcesService } from './curriculum-resources.service';
import { CurriculumJobsService } from './curriculum-jobs.service';
import { buildInstructionalSequence,currentTasks,fingerprint,InstructionalDay,sequenceConfiguration } from './instructional-sequence';
import * as dto from './curriculum.dto';
const mandatory=['LESSON_TEMPLATE','ACTIVITY','WORKSHEET','ASSESSMENT_TEMPLATE'] as const;
@Injectable()
export class CurriculumExecutionService {
 constructor(private readonly curriculum:CurriculumService,private readonly resources:CurriculumResourcesService,private readonly jobs:CurriculumJobsService){}
 private get db(){return this.curriculum.db;}
 async lock(user:any,id:string,raw:unknown){
  await this.curriculum.schoolAdmin(user);const a=await this.curriculum.adoption(user,id),d=dto.parse(dto.revisionSchema,raw);
  if(a.status!=='APPROVED')throw new ConflictException('Approve the reviewed syllabus before locking.');dto.publishable(a.content);
  return this.db.$transaction(async tx=>{
   await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${user.schoolId+':curriculum-lock'}))`;
   const existing=await tx.curriculumLock.findUnique({where:{adoptionId:id}});if(existing)return existing;
   const current=await tx.schoolCurriculum.findFirst({where:{id,schoolId:user.schoolId,status:'APPROVED',revision:d.revision}});if(!current)throw new ConflictException('Curriculum changed; reload.');
   const overlapping=await tx.schoolCurriculumMapping.findFirst({where:{schoolId:user.schoolId,adoptionId:{not:id},adoption:{status:'APPROVED',academicYearId:a.academicYearId,lock:{isNot:null}},OR:a.mappings.map(m=>({classId:m.classId,sectionId:m.sectionId,subjectId:m.subjectId}))}});if(overlapping)throw new ConflictException('This class, section and subject already have an active locked syllabus. Create a revision of that syllabus.');
   const locked=await tx.curriculumLock.create({data:{adoptionId:id,schoolId:user.schoolId,fingerprint:fingerprint(current.content),lockedById:user.id}});
   await this.curriculum.audit(tx,user,'CURRICULUM_LOCKED',id,{fingerprint:locked.fingerprint});return locked;
  });
 }
 async readiness(user:any,id:string){
  const a=await this.curriculum.adoption(user,id),content=dto.parse(dto.contentSchema,a.content),resources=await this.resources.list(user,{adoptionId:id});
  const topics=dto.flatten(content).filter(e=>a.allowedMappings.some(m=>m.categoryCode===e.category.code&&m.subjectCode===e.subject.code)).map(e=>{
   const own=resources.filter(r=>r.topicCode===e.topic.code),missing=mandatory.filter(type=>!own.some(r=>r.type===type));
   return {code:e.topic.code,title:e.topic.title,missing,resources:own.map(r=>({id:r.id,title:r.title,type:r.type,status:r.status})),ready:mandatory.every(type=>own.some(r=>r.type===type&&r.status==='PUBLISHED'))};
  });
  const jobs=await this.db.aiGeneration.findMany({where:{schoolId:user.schoolId,feature:'CURRICULUM_JOB',input:{path:['adoptionId'],equals:id}},select:{id:true,input:true,generationStatus:true,error:true},orderBy:{createdAt:'desc'},take:5000});
  return {lock:await this.db.curriculumLock.findUnique({where:{adoptionId:id}}),topics:topics.map(t=>({...t,jobs:jobs.filter(j=>(j.input as any).topicCode===t.code).map(j=>({id:j.id,type:(j.input as any).resourceType,status:j.generationStatus,error:j.error}))})),total:topics.length,published:topics.filter(t=>t.ready).length,mandatory};
 }
 async generateMissing(user:any,id:string,raw:unknown){
  const a=await this.curriculum.adoption(user,id,'LESSON_PLAN_MANAGE');const d=dto.parse(z.object({topicCode:dto.code.optional()}).strict(),raw);
  if(a.status!=='APPROVED'||!await this.db.curriculumLock.findUnique({where:{adoptionId:id}}))throw new ConflictException('Lock the approved curriculum first.');
  const ready=await this.readiness(user,id),topics=ready.topics.filter(t=>!d.topicCode||t.code===d.topicCode);if(!topics.length)throw new BadRequestException('Select a mapped topic.');
  // Each resource is an independent durable job; failures do not discard other resources.
  const jobs=[],errors:Array<{topicCode:string;type:string;message:string}>=[];for(const topic of topics)for(const type of topic.missing){try{jobs.push(await this.jobs.enqueue(user,{action:'RESOURCE',adoptionId:id,topicCode:topic.code,resourceType:type}));}catch(error){errors.push({topicCode:topic.code,type,message:(error as Error).message});}}
  return {jobs,queued:jobs.length,topics:topics.length,errors,status:errors.length?'PARTIALLY_QUEUED':'QUEUED'};
 }
 async plans(user:any,id:string){const a=await this.curriculum.adoption(user,id);const plans=await this.db.curriculumInstructionalPlan.findMany({where:{schoolId:user.schoolId,adoptionId:id,classId:{in:a.allowedMappings.map(m=>m.classId)}},orderBy:{createdAt:'desc'}});return plans.map(p=>({...p,days:(p.days as unknown as InstructionalDay[]).map(d=>({...d,tasks:d.tasks.filter(t=>a.allowedMappings.some(m=>m.classId===p.classId&&m.subjectCode===t.subjectCode))}))}));}
 async coverage(user:any,id:string){
  const a=await this.curriculum.adoption(user,id),plans=await this.db.curriculumInstructionalPlan.findMany({where:{schoolId:user.schoolId,adoptionId:id,status:'APPROVED'},include:{progression:{where:{sectionId:{in:a.allowedMappings.map(m=>m.sectionId)}}}}}),rows:any[]=[];
  for(const p of plans)for(const s of p.progression){
   const mappings=a.allowedMappings.filter(m=>m.classId===p.classId&&m.sectionId===s.sectionId),planned=(p.days as unknown as InstructionalDay[]).flatMap(d=>d.tasks).filter(t=>mappings.some(m=>m.subjectCode===t.subjectCode));
   const completed=new Set((s.history as any[]).flatMap(h=>h.tasks.filter((t:any)=>t.status==='COMPLETED').map((t:any)=>t.id)));
   for(const [id,v] of Object.entries(s.tasks as any))if((v as any).status==='COMPLETED')completed.add(id);
   for(const code of [...new Set(planned.map(t=>t.topicCode))]){const tasks=planned.filter(t=>t.topicCode===code),done=tasks.filter(t=>completed.has(t.id)).length;rows.push({planId:p.id,classId:p.classId,sectionId:s.sectionId,topicCode:code,title:tasks[0].title,planned:tasks.length,completed:done,percentage:Math.round(done/tasks.length*100)});}
  }
  return {rows,note:'Teaching coverage counts completed presentations in each section. Individual competency progression is recorded separately.'};
 }
 async createPlan(user:any,id:string,raw:unknown){
  await this.curriculum.schoolAdmin(user);const a=await this.curriculum.adoption(user,id),config=dto.parse(sequenceConfiguration,raw),lock=await this.db.curriculumLock.findUnique({where:{adoptionId:id}});
  if(!lock||a.status!=='APPROVED')throw new ConflictException('Lock an active syllabus before planning.');
  let days:InstructionalDay[];try{days=buildInstructionalSequence(a.content,config,a.allowedMappings);}catch(e){throw new BadRequestException((e as Error).message);}
  return this.db.curriculumInstructionalPlan.create({data:{schoolId:user.schoolId,adoptionId:id,classId:config.classId,fingerprint:lock.fingerprint,configuration:config,days:days as any,createdById:user.id}});
 }
 async plan(user:any,id:string){const p=await this.db.curriculumInstructionalPlan.findFirst({where:{id,schoolId:user.schoolId}});if(!p)throw new NotFoundException('Instructional plan not found.');const a=await this.curriculum.adoption(user,p.adoptionId);if(!a.allowedMappings.some(m=>m.classId===p.classId))throw new ForbiddenException('Class assignment required.');return {p,a};}
 async approvePlan(user:any,id:string,raw:unknown){await this.curriculum.schoolAdmin(user);const {p,a}=await this.plan(user,id),d=dto.parse(dto.revisionSchema,raw);if(a.status!=='APPROVED')throw new ConflictException('The syllabus is no longer active.');return this.db.$transaction(async tx=>{
  await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${user.schoolId+':instructional-plan:'+p.adoptionId+':'+p.classId}))`;
  if(await tx.curriculumInstructionalPlan.findFirst({where:{schoolId:user.schoolId,adoptionId:p.adoptionId,classId:p.classId,status:'APPROVED'}}))throw new ConflictException('An approved instructional plan already exists for this class and syllabus. Use a syllabus revision to preserve teaching history.');
  const changed=await tx.curriculumInstructionalPlan.updateMany({where:{id,revision:d.revision,status:'DRAFT'},data:{status:'APPROVED',approvedById:user.id,approvedAt:new Date(),revision:{increment:1}}});if(!changed.count)throw new ConflictException('Only the current draft can be approved.');
  const sections=[...new Set(a.mappings.filter(m=>m.classId===p.classId).map(m=>m.sectionId))];for(const sectionId of sections)await tx.curriculumSectionProgress.create({data:{schoolId:user.schoolId,planId:id,sectionId}});
  await this.curriculum.audit(tx,user,'INSTRUCTIONAL_PLAN_APPROVED',id);return {updated:true};
 });}
 private async section(user:any,id:string,sectionId:string,write=false){const {p,a}=await this.plan(user,id);if(write)await this.curriculum.access(user,'LESSON_PLAN_MANAGE');const mappings=a.allowedMappings.filter(m=>m.classId===p.classId&&m.sectionId===sectionId);if(!mappings.length)throw new ForbiddenException('Section assignment required.');const state=await this.db.curriculumSectionProgress.findUnique({where:{planId_sectionId:{planId:id,sectionId}}});if(!state)throw new NotFoundException('Approve this plan before teaching.');return {p,a,state,mappings};}
 async workspace(user:any,id:string,sectionId:string){const {p,state,mappings}=await this.section(user,id,sectionId),days=p.days as unknown as InstructionalDay[],history=state.history as any[];
  const tasks=currentTasks(days,state.dayIndex,history).filter(t=>mappings.some(m=>m.subjectCode===t.subjectCode)),resources=(await this.resources.list(user,{adoptionId:p.adoptionId})).filter(r=>r.status==='PUBLISHED'&&tasks.some(t=>t.topicCode===r.topicCode));
  const visible=(t:any)=>mappings.some(m=>m.subjectCode===t.subjectCode),visibleIds=new Set(days.flatMap(d=>d.tasks.filter(visible).map(t=>t.id)));
  const safeState={...state,tasks:Object.fromEntries(Object.entries(state.tasks as any).filter(([id])=>visibleIds.has(id))),history:history.map(h=>({...h,tasks:h.tasks.filter(visible),carryForward:(h.carryForward||[]).filter(visible)}))};
  return {plan:{id:p.id,status:p.status,adoptionId:p.adoptionId},state:safeState,day:days[state.dayIndex]?{...days[state.dayIndex],tasks:days[state.dayIndex].tasks.filter(visible)}:null,totalDays:days.length,tasks,resources};
 }
 async progress(user:any,id:string,sectionId:string,raw:unknown){const {p,a,state,mappings}=await this.section(user,id,sectionId,true),d=dto.parse(z.object({revision:z.number().int().positive(),action:z.enum(['TASK','PAUSE','RESUME','CLOSE']),taskId:z.string().max(100).optional(),status:z.enum(['STARTED','COMPLETED','PARTIAL','POSTPONED','REVISION']).optional(),notes:z.string().max(4000).default(''),actualDate:z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional()}).strict(),raw);
  if(a.status!=='APPROVED')throw new ConflictException('This syllabus is historical. Existing completion records are preserved.');
  const days=p.days as unknown as InstructionalDay[],history=state.history as any[],tasks=currentTasks(days,state.dayIndex,history),records={...(state.tasks as any)};if(state.dayIndex>=days.length)throw new ConflictException('All planned instructional days are closed.');
  const date=d.actualDate?new Date(d.actualDate+'T00:00:00Z'):new Date();if(isNaN(+date)||(d.actualDate&&date.toISOString().slice(0,10)!==d.actualDate)||+date>Date.now())throw new BadRequestException('Use a valid actual date that is not in the future.');
  if(state.paused&&!['RESUME'].includes(d.action))throw new ConflictException('Resume progression before recording teaching.');
  let update:any={revision:{increment:1}};
  if(d.action==='TASK'){const task=tasks.find(t=>t.id===d.taskId);if(!task||!d.status||!mappings.some(m=>m.subjectCode===task.subjectCode))throw new ForbiddenException('Choose an assigned teaching task and status.');if(['STARTED','COMPLETED'].includes(d.status)){const published=(await this.resources.list(user,{adoptionId:a.id})).filter(r=>r.topicCode===task.topicCode&&r.status==='PUBLISHED');if(mandatory.some(type=>!published.some(r=>r.type===type)))throw new ConflictException('Review and publish all mandatory teaching resources before starting or completing this topic.');}records[task.id]={status:d.status,notes:d.notes,actualDate:date.toISOString().slice(0,10),actorId:user.id};update.tasks=records;}
  if(d.action==='PAUSE'||d.action==='RESUME')update.paused=d.action==='PAUSE';
  if(d.action==='CLOSE'){
   if(a.mappings.filter(m=>m.classId===p.classId&&m.sectionId===sectionId).some(m=>!mappings.some(v=>v.id===m.id)))throw new ForbiddenException('Closing a day requires assignment to every subject in this section or school administrator access.');
   const unfinished=tasks.filter(t=>records[t.id]?.status!=='COMPLETED');if(state.dayIndex===days.length-1&&unfinished.length)throw new ConflictException('Complete remaining tasks before closing the final day.');
   history.push({dayIndex:state.dayIndex,term:days[state.dayIndex].term,dayNumber:days[state.dayIndex].number,closedAt:new Date().toISOString(),actorId:user.id,actualDate:date.toISOString().slice(0,10),tasks:tasks.map(t=>({...t,...records[t.id]})),carryForward:unfinished});update={...update,dayIndex:{increment:1},tasks:{},history};
  }
  await this.db.$transaction(async tx=>{const changed=await tx.curriculumSectionProgress.updateMany({where:{id:state.id,revision:d.revision},data:update});if(!changed.count)throw new ConflictException('Progress changed; reload. This day may already have advanced.');await this.curriculum.audit(tx,user,'INSTRUCTIONAL_'+d.action,state.id,{sectionId,dayIndex:state.dayIndex});});return this.workspace(user,id,sectionId);
 }
}
