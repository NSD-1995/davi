import { BadRequestException, ConflictException, ForbiddenException, NotFoundException } from '@nestjs/common';
import { z } from 'zod';
import * as dto from './curriculum.dto';
import { CurriculumService } from './curriculum.service';
import { currentSubscription, subscriptionState } from '../platform/subscription-rules';
import { notifySchoolAdmins } from '../notifications/event-notifications';
const schema=z.object({schoolId:z.string().uuid(),academicYearId:z.string().uuid(),versionId:z.string().uuid(),programCode:z.enum(['MONTESSORI','PRE_PRIMARY','PRIMARY','MIDDLE_SCHOOL','SECONDARY','HIGHER_SECONDARY']),mappings:z.array(dto.mappingSchema).min(1).max(100)}).strict();
export async function assignPublished(service:CurriculumService,user:any,raw:unknown){
 await service.platform(user);const d=dto.parse(schema,raw);
 return service.db.$transaction(async tx=>{
  await tx.$queryRawUnsafe('SELECT id FROM "School" WHERE id = $1 FOR UPDATE',d.schoolId);
  const [school,program,subscription,version]=await Promise.all([tx.school.findUnique({where:{id:d.schoolId}}),tx.schoolProgramEntitlement.findUnique({where:{schoolId_code:{schoolId:d.schoolId,code:d.programCode}}}),currentSubscription(tx,d.schoolId),tx.curriculumVersion.findFirst({where:{id:d.versionId,status:'PUBLISHED',template:{archivedAt:null}}})]);
  if(!school||school.status!=='ACTIVE'||!program)throw new ForbiddenException('An active school with the selected program entitlement is required.');
  if(!subscription||!['ACTIVE','TRIAL','GRACE_PERIOD'].includes(subscriptionState(subscription))||!(subscription.enabledModules as string[]).includes('ai_syllabus'))throw new ForbiddenException('Current DAVI curriculum access is required.');
  if(!version)throw new NotFoundException('Published curriculum not found.');
  const content=dto.parse(dto.contentSchema,version.content);
  await service.mappings({schoolId:d.schoolId,roles:['school-admin']},d.academicYearId,content,d.mappings);
  for(const mapping of d.mappings){
   const klass=await tx.schoolClass.findUnique({where:{id:mapping.classId}});
   if(klass?.academicGroup!==d.programCode)throw new BadRequestException('Class educational program does not match the selected entitlement.');
   if(await tx.schoolCurriculum.findFirst({where:{schoolId:d.schoolId,academicYearId:d.academicYearId,versionId:d.versionId,status:{not:'ARCHIVED'},mappings:{some:{classId:mapping.classId,sectionId:mapping.sectionId,subjectCode:mapping.subjectCode}}}}))throw new ConflictException('This published version is already assigned to that class and subject.');
  }
  const row=await tx.schoolCurriculum.create({data:{schoolId:d.schoolId,academicYearId:d.academicYearId,versionId:d.versionId,name:'DAVI '+version.label,sourceType:'DAVI_STANDARD',assignedProgramCode:d.programCode,status:'APPROVED',content:version.content as any,createdById:user.id,reviewedAt:new Date(),reviewedById:user.id,approvedAt:new Date(),approvedById:user.id,mappings:{create:d.mappings.map(m=>({...m,academicYearId:d.academicYearId}))}}});
  await tx.auditLog.create({data:{schoolId:d.schoolId,actorId:user.id,method:'POST',path:'/curriculum/assignments',action:'CURRICULUM_ASSIGNED',entityType:'SchoolCurriculum',entityId:row.id,metadata:{versionId:d.versionId,programCode:d.programCode}}});
  await notifySchoolAdmins(tx,d.schoolId,'CURRICULUM_ASSIGNED',row.id,'DAVI curriculum assigned','A published curriculum version is available in your school curriculum workspace.');return row;
 });
}
export async function assignmentOptions(service:CurriculumService,user:any,schoolId?:string){
 await service.platform(user);const db=service.db;
 const [schools,versions,assignments]=await Promise.all([db.school.findMany({where:{status:'ACTIVE'},select:{id:true,name:true,programEntitlements:{select:{code:true}}},orderBy:{name:'asc'}}),db.curriculumVersion.findMany({where:{status:'PUBLISHED',template:{archivedAt:null}},select:{id:true,label:true,content:true,template:{select:{name:true}}}}),db.schoolCurriculum.findMany({where:{sourceType:'DAVI_STANDARD',...(schoolId?{schoolId}:{})},select:{id:true,name:true,status:true,schoolId:true,academicYearId:true,school:{select:{name:true}},version:{select:{label:true}},createdAt:true},orderBy:{createdAt:'desc'},take:100})]);
 if(!schoolId)return {schools,versions,assignments,years:[],classes:[],subjects:[],terms:[]};
 const [years,classes,subjects,terms]=await Promise.all([db.academicYear.findMany({where:{schoolId},select:{id:true,name:true}}),db.schoolClass.findMany({where:{schoolId,status:'ACTIVE'},select:{id:true,name:true,academicYearId:true,academicGroup:true,sections:{select:{id:true,name:true}}}}),db.subject.findMany({where:{schoolId,status:'ACTIVE'},select:{id:true,name:true}}),db.schoolTerm.findMany({where:{schoolId},select:{id:true,name:true,academicYearId:true}})]);
 return {schools,versions,assignments,years,classes,subjects,terms};
}
