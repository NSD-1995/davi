import { PLATFORM_ROLES } from './platform-permissions';
import { BadRequestException, Controller, ForbiddenException, Get, Header, Injectable, NotFoundException, Param, Query, Req, UseGuards } from '@nestjs/common';
import { z } from 'zod';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';



export const kinds = ['students','parents','teachers','staff','administrators'] as const;
const querySchema = z.object({search:z.string().trim().max(100).default(''),schoolId:z.string().max(100).optional(),role:z.string().max(80).optional(),status:z.enum(['ACTIVE','INACTIVE','SUSPENDED']).optional(),from:z.iso.date().optional(),to:z.iso.date().optional(),page:z.coerce.number().int().min(1).max(100000).default(1),sort:z.enum(['createdAt','firstName','lastName']).default('createdAt'),direction:z.enum(['asc','desc']).default('desc')}).strict();
export function directoryQuery(input:unknown){const result=querySchema.safeParse(input);if(!result.success)throw new BadRequestException('Invalid directory filters');if(result.data.from&&result.data.to&&result.data.from>result.data.to)throw new BadRequestException('Invalid date range');return result.data;}
export function maskedContact(value:string|null){return value?'••••':null;}
@Injectable()
export class PlatformPeopleService {
 constructor(private readonly p:PrismaService){}
 async authorize(user:any,permission:string){
  if(!user?.id||user.schoolId)throw new ForbiddenException('Platform access required');
  const roles=await this.p.userRole.findMany({where:{userId:user.id,schoolId:null,role:{schoolId:null,isActive:true,code:{in:[...PLATFORM_ROLES]}}},include:{role:{include:{rolePermissions:{include:{permission:true}}}}}});
  if(!roles.some(r=>r.role.code==='SUPER_ADMIN'||r.role.rolePermissions.some(p=>p.permission.code===permission)))throw new ForbiddenException('Missing platform permission');
 }
 scope(kind:string,schoolId?:string):Prisma.UserWhereInput {
  switch(kind){
   case 'students':return {student:{is:{...(schoolId?{enrollments:{some:{schoolId}}}:{})}}};
   case 'parents':return {parent:{is:{...(schoolId?{memberships:{some:{schoolId}}}:{})}}};
   case 'teachers':return {teacher:{is:{...(schoolId?{schoolId}:{})}}};
   case 'staff':return {staff:{is:{staffCategory:{in:['NON_TEACHING','ADMIN']},...(schoolId?{schoolId}:{})}}};
   case 'administrators':return {schoolId:schoolId||{not:null},roles:{some:{role:{code:'SCHOOL_ADMIN',isActive:true}}}};
   default:throw new BadRequestException('Invalid directory');
  }
 }
 async overview(user:any){
  await this.authorize(user,'platform.people.statistics');
  return this.p.$transaction(async tx=>{
   const counts=await Promise.all(kinds.map(kind=>tx.user.count({where:this.scope(kind)})));
   const [accounts,activated,inactive,pending,memberships,growth,programs,uniquePeople,studentMemberships]=await Promise.all([
    tx.user.count(),tx.user.count({where:{status:'ACTIVE',mustChangePassword:false}}),tx.user.count({where:{status:{not:'ACTIVE'}}}),tx.user.count({where:{status:'ACTIVE',mustChangePassword:true}}),tx.parentSchoolMembership.count(),
    tx.$queryRaw<Array<{month:string;registrations:number;cumulative:number}>>`SELECT to_char(date_trunc('month', "createdAt"), 'YYYY-MM') AS month, count(*)::int AS registrations, (sum(count(*)) OVER (ORDER BY date_trunc('month', "createdAt")))::int AS cumulative FROM "User" GROUP BY date_trunc('month', "createdAt") ORDER BY date_trunc('month', "createdAt")`,
    tx.$queryRaw`SELECT coalesce(c."academicGroup", 'Unspecified') AS program, count(DISTINCT e."studentId")::int AS students FROM "StudentEnrollment" e JOIN "SchoolClass" c ON c.id=e."classId" WHERE e.status='ACTIVE' GROUP BY c."academicGroup"`,tx.user.count({where:{OR:kinds.map(kind=>this.scope(kind))}}),tx.studentEnrollment.count()
   ]);
   return {counts:Object.fromEntries(kinds.map((kind,i)=>[kind,counts[i]])),accounts,activated,inactive,pending,uniquePeople,studentSchoolMemberships:studentMemberships,parentSchoolMemberships:memberships,growth,programs,definitions:'People are deduplicated by existing User identity, not names or email. Non-teaching staff includes admin/accounts staff. Role populations overlap. Accounts count unique User IDs; parents count unique identities across children and memberships. Growth is registered accounts by creation date, not historical active population. Program totals count distinct students per active enrollment program and may overlap.'};
  },{isolationLevel:Prisma.TransactionIsolationLevel.RepeatableRead});
 }
 async directory(user:any,kind:string,input:unknown,id?:string,contacts=false){
  if(id!==undefined&&(typeof id!=="string"||!id||id.length>100))throw new BadRequestException("Invalid person identifier");
  this.scope(kind);await this.authorize(user,`platform.people.${kind}`);
  if(contacts){if(kind==='students')throw new ForbiddenException('Student contacts are excluded');await this.authorize(user,'platform.people.contacts');}
  const q=directoryQuery(input);const end=q.to?new Date(q.to):undefined;if(end)end.setUTCDate(end.getUTCDate()+1);
  const where:Prisma.UserWhereInput={AND:[this.scope(kind,q.schoolId),...(id?[{id}]:[]),...(q.role?[{roles:{some:{role:{code:q.role,isActive:true}}}}]:[]),...(q.status?[{status:q.status}]:[]),...(q.from||end?[{createdAt:{gte:q.from?new Date(q.from):undefined,lt:end}}]:[]),...(q.search?[{OR:[...['firstName','lastName','id'].map(key=>({[key]:{contains:q.search,mode:'insensitive' as const}})),...(kind==='students'?[{student:{is:{studentCode:{contains:q.search,mode:'insensitive' as const}}}}]:[]),...(kind==='teachers'?[{teacher:{is:{teacherCode:{contains:q.search,mode:'insensitive' as const}}}}]:[]),...(kind==='staff'?[{staff:{is:{employeeId:{contains:q.search,mode:'insensitive' as const}}}}]:[]),...(kind==='parents'?[{parent:{is:{memberships:{some:{...(q.schoolId?{schoolId:q.schoolId}:{}),parentCode:{contains:q.search,mode:'insensitive' as const}}}}}}]:[])]}]:[])]};
  return this.p.$transaction(async tx=>{
   const select:Prisma.UserSelect={id:true,firstName:true,lastName:true,status:true,mustChangePassword:true,createdAt:true,lastLoginAt:kind!=='students',...(kind!=='students'?{email:true,phone:true}:{}),school:{select:{id:true,name:true}},roles:{select:{schoolId:true,role:{select:{code:true}}}},
    ...(kind==='students'?{student:{select:{id:true,studentCode:true,status:true,enrollments:{where:q.schoolId?{schoolId:q.schoolId}:undefined,select:{id:true,status:true,school:{select:{id:true,name:true}},schoolClass:{select:{name:true,academicGroup:true}},section:{select:{name:true}}}}}}}:{}),
    ...(kind==='parents'?{parent:{select:{id:true,relationshipToStudent:true,studentParents:{select:{relationshipType:true}},memberships:{where:q.schoolId?{schoolId:q.schoolId}:undefined,select:{parentCode:true,status:true,school:{select:{id:true,name:true}}}}}}}:{}),
    ...(kind==='teachers'?{teacher:{select:{id:true,teacherCode:true,status:true,specialization:true,academicAssignments:{where:{isActive:true},select:{assignmentRole:true,responsibilityType:true,schoolClass:{select:{name:true,academicGroup:true}},subject:{select:{name:true}}}}}}}:{}),...(kind==='staff'?{staff:{select:{id:true,employeeId:true,status:true,staffCategory:true,categoryDefinition:{select:{name:true}}}}}:{})};
   const [rows,total]=await Promise.all([tx.user.findMany({where,select,take:id?1:25,skip:id?0:(q.page-1)*25,orderBy:[{[q.sort]:q.direction},{id:'asc'}]}),tx.user.count({where})]);
   if(id&&!rows.length)throw new NotFoundException('Person not found');
   if(contacts)await tx.auditLog.create({data:{actorId:user.id,action:'PLATFORM_PEOPLE_CONTACT_ACCESS',entityType:'User',entityId:id,method:'GET',path:'/platform/people/'+kind+'/'+id+'/contacts'}});
   const items=rows.map((row:any)=>({...row,...(kind!=='students'&&!contacts?{email:maskedContact(row.email),phone:maskedContact(row.phone)}:{}),promotionalConsent:false}));
   return {items,total,page:q.page,pageSize:25};
  },{isolationLevel:Prisma.TransactionIsolationLevel.RepeatableRead});
 }
}
@Controller('platform/people')
@UseGuards(JwtAuthGuard)
export class PlatformPeopleController {
 constructor(private readonly s:PlatformPeopleService){}
 @Header('Cache-Control','no-store') @Get('overview')overview(@Req()r:any){return this.s.overview(r.user);}
 @Header('Cache-Control','no-store') @Get(':kind')list(@Req()r:any,@Param('kind')kind:string,@Query()q:any){return this.s.directory(r.user,kind,q);}
 @Header('Cache-Control','no-store') @Get(':kind/:id')detail(@Req()r:any,@Param('kind')kind:string,@Param('id')id:string){return this.s.directory(r.user,kind,{},id);}
 @Header('Cache-Control','no-store') @Get(':kind/:id/contacts')contacts(@Req()r:any,@Param('kind')kind:string,@Param('id')id:string){return this.s.directory(r.user,kind,{},id,true);}
}



