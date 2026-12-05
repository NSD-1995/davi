import { BadRequestException, ConflictException, Controller, Param, Post, Body, Req, UseGuards } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { RolesGuard } from '../auth/roles.guard';
import { RequireRoles } from '../auth/roles.decorator';
import { PLATFORM_ROLES } from './platform-permissions';
@Controller('platform/users')
@UseGuards(JwtAuthGuard,RolesGuard)
@RequireRoles('super-admin')
export class PlatformRoleController {
 constructor(private readonly p:PrismaService){}
 @Post(':id/role')async assign(@Req()r:any,@Param('id')id:string,@Body()body:any){
  if(!PLATFORM_ROLES.includes(body?.role))throw new BadRequestException('Choose a predefined platform role');
  if(r.user.id===id)throw new ConflictException('You cannot change your own platform role');
  return this.p.$transaction(async tx=>{
   const user=await tx.user.findUnique({where:{id},select:{schoolId:true,status:true,roles:{include:{role:true}}}});
   if(!user||user.schoolId)throw new BadRequestException('Platform account required');
   const owner=user.status==='ACTIVE'&&user.roles.some(a=>a.schoolId===null&&a.role.schoolId===null&&a.role.isActive&&a.role.code==='SUPER_ADMIN');
   if(owner&&body.role!=='SUPER_ADMIN'&&await tx.user.count({where:{schoolId:null,status:'ACTIVE',roles:{some:{schoolId:null,role:{schoolId:null,code:'SUPER_ADMIN',isActive:true}}}}})<=1)throw new ConflictException('The last active platform owner must be retained');
   const role=await tx.role.findFirst({where:{schoolId:null,code:body.role,isActive:true}});if(!role)throw new BadRequestException('Apply predefined role migration first');
   await tx.userRole.deleteMany({where:{userId:id,schoolId:null}});
   await tx.userRole.create({data:{userId:id,roleId:role.id}});
   await tx.user.update({where:{id},data:{sessionVersion:{increment:1}}});
   await tx.auditLog.create({data:{actorId:r.user.id,action:'PLATFORM_ROLE_CHANGED',entityType:'User',entityId:id,method:'POST',path:'/platform/users/'+id+'/role',metadata:{role:body.role}}});
   return {id,role:body.role};
  },{isolationLevel:Prisma.TransactionIsolationLevel.Serializable});
 }
}
