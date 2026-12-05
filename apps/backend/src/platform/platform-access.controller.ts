import { notifySchoolAdmins } from '../notifications/event-notifications';
import { BadRequestException, Body, Controller, ForbiddenException, Get, Param, Post, Req, UseGuards } from '@nestjs/common';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { PrismaService } from '../prisma/prisma.service';
import { currentSubscription, subscriptionState } from './subscription-rules';

/** Account/status/support remain available when operational access expires. */
@Controller('platform-access')
@UseGuards(JwtAuthGuard)
export class PlatformAccessController {
 constructor(private readonly db:PrismaService){}
 private school(req:any,manage=false){if(manage&&!req.user.roles.includes('school-admin'))throw new ForbiddenException('School administrator access is required for support requests.');if(!req.user.schoolId)throw new ForbiddenException('A school account is required.');return req.user.schoolId;}
 @Get() async status(@Req()req:any){const schoolId=this.school(req);const row=await currentSubscription(this.db,schoolId);return {schoolStatus:req.user.school.status,subscription:row?{status:subscriptionState(row),startDate:row.startDate,endDate:row.endDate||row.currentPeriodEnd,enabledModules:row.enabledModules,graceDays:row.graceDays}:null};}
 @Get('support') list(@Req()req:any){return this.db.platformSupportTicket.findMany({where:{schoolId:this.school(req,true)},include:{messages:{where:{internal:false},orderBy:{createdAt:'asc'}}},orderBy:{updatedAt:'desc'},take:100});}
 @Post('support') async create(@Req()req:any,@Body()body:any){
  if(typeof body?.subject!=='string'||typeof body?.message!=='string')throw new BadRequestException('A plain-text subject and message are required.');
  const schoolId=this.school(req,true),subject=String(body.subject||'').trim(),message=String(body.message||'').trim();
  const category=body.category||'GENERAL';if(!['TECHNICAL','SCHOOL_CONFIGURATION','SUBSCRIPTION','CURRICULUM','AI_CONTENT','NOTIFICATION','FEATURE_REQUEST','GENERAL'].includes(category))throw new BadRequestException('Choose a supported request category.');
  if(!subject||subject.length>200||!message||message.length>10000)throw new BadRequestException('A subject and message are required.');
  return this.db.$transaction(async tx=>{const ticket=await tx.platformSupportTicket.create({data:{schoolId,category,subject,requesterEmail:req.user.email,requesterName:req.user.firstName,messages:{create:{authorId:req.user.id,authorName:req.user.firstName,body:message}}}});await tx.auditLog.create({data:{schoolId,actorId:req.user.id,method:'POST',path:'/platform-access/support',action:'SUPPORT_CREATED',entityType:'PlatformSupportTicket',entityId:ticket.id}});await notifySchoolAdmins(tx,schoolId,'SUPPORT_CREATED',ticket.id,'Support request received','Your school support request has been recorded. DAVI will respond in the support conversation.');return ticket;});
 }
 @Post('support/:id/replies') async reply(@Req()req:any,@Param('id')id:string,@Body()body:any){
  if(typeof body?.message!=='string')throw new BadRequestException('A plain-text reply is required.');
  const schoolId=this.school(req,true),text=String(body.message||'').trim();if(!text||text.length>10000)throw new BadRequestException('Enter a reply up to 10,000 characters.');
  return this.db.$transaction(async tx=>{const ticket=await tx.platformSupportTicket.findFirst({where:{id,schoolId}});if(!ticket)throw new ForbiddenException('Support request is unavailable.');await tx.platformSupportMessage.create({data:{ticketId:id,authorId:req.user.id,authorName:req.user.firstName,body:text}});await tx.auditLog.create({data:{schoolId,actorId:req.user.id,method:'POST',path:'/platform-access/support',action:'SUPPORT_SCHOOL_REPLY',entityType:'PlatformSupportTicket',entityId:id}});return tx.platformSupportTicket.update({where:{id},data:{status:'OPEN',resolvedAt:null}});});
 }
}
