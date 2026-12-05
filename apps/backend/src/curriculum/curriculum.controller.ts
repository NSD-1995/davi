import { assignPublished, assignmentOptions } from './platform-assignment';
import { notifySchoolAdmins } from '../notifications/event-notifications';
import { BadRequestException,Body, Controller, Get, Param, Patch, Post, Query, Req, Res,UseGuards } from '@nestjs/common';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { CurriculumService } from './curriculum.service';
import { CurriculumJobsService } from './curriculum-jobs.service';
import { CurriculumResourcesService } from './curriculum-resources.service';
import { CurriculumExecutionService } from './curriculum-execution.service';
import { syllabusBook } from './syllabus-book';
import { bookNavigation,bookPage } from './book-navigation';
@Controller('curriculum') @UseGuards(JwtAuthGuard)
export class CurriculumController {
 constructor(private readonly service:CurriculumService,private readonly jobs:CurriculumJobsService,private readonly resources:CurriculumResourcesService,private readonly execution:CurriculumExecutionService){}
 @Post('adoptions/:id/lock') lock(@Req() r:any,@Param('id') id:string,@Body() body:unknown){return this.execution.lock(r.user,id,body);}
 @Get('adoptions/:id/packages') packages(@Req() r:any,@Param('id') id:string){return this.execution.readiness(r.user,id);}
 @Post('adoptions/:id/packages') generatePackages(@Req() r:any,@Param('id') id:string,@Body() body:unknown){return this.execution.generateMissing(r.user,id,body);}
 @Get('adoptions/:id/instructional-plans') plans(@Req() r:any,@Param('id') id:string){return this.execution.plans(r.user,id);}
 @Get('adoptions/:id/instructional-coverage') instructionalCoverage(@Req() r:any,@Param('id') id:string){return this.execution.coverage(r.user,id);}
 @Post('adoptions/:id/instructional-plans') createPlan(@Req() r:any,@Param('id') id:string,@Body() body:unknown){return this.execution.createPlan(r.user,id,body);}
 @Post('instructional-plans/:id/approve') approvePlan(@Req() r:any,@Param('id') id:string,@Body() body:unknown){return this.execution.approvePlan(r.user,id,body);}
 @Get('instructional-plans/:id/sections/:sectionId') workspace(@Req() r:any,@Param() p:any){return this.execution.workspace(r.user,p.id,p.sectionId);}
 @Post('instructional-plans/:id/sections/:sectionId') progress(@Req() r:any,@Param() p:any,@Body() body:unknown){return this.execution.progress(r.user,p.id,p.sectionId,body);}
 @Get('assignments')assignments(@Req()r:any,@Query('schoolId')schoolId?:string){return assignmentOptions(this.service,r.user,schoolId);}
 @Post('assignments')assign(@Req()r:any,@Body()body:unknown){return assignPublished(this.service,r.user,body);}
 @Post('assignments/:id/revoke')async revoke(@Req()r:any,@Param('id')id:string,@Body()body:any){await this.service.platform(r.user);if(!String(body.reason||'').trim())throw new BadRequestException('A revocation reason is required.');return this.service.db.$transaction(async tx=>{const row=await tx.schoolCurriculum.findUnique({where:{id}});if(!row)throw new BadRequestException('Assignment not found.');await tx.schoolCurriculum.update({where:{id},data:{status:'ARCHIVED',accessRevokedAt:new Date()}});await tx.auditLog.create({data:{schoolId:row.schoolId,actorId:r.user.id,action:'CURRICULUM_ASSIGNMENT_REVOKED',method:'POST',path:'/curriculum/assignments',entityType:'SchoolCurriculum',entityId:id,metadata:{reason:body.reason}}});await notifySchoolAdmins(tx,row.schoolId,'CURRICULUM_REVOKED',id,'Curriculum access revoked','DAVI revoked a curriculum assignment. Your school records are preserved.');return {revoked:true};});}
 @Get('templates') templates(@Req() r:any){return this.service.templates(r.user);}
 @Get('reviewers') reviewers(@Req() r:any){return this.service.reviewerCandidates(r.user);}
 @Post('templates') create(@Req() r:any,@Body() body:unknown){return this.service.createTemplate(r.user,body);}
 @Patch('templates/:id') configure(@Req() r:any,@Param('id') id:string,@Body() body:unknown){return this.service.configureTemplate(r.user,id,body);}
 @Post('samples') samples(@Req() r:any){return this.service.seed(r.user);}
 @Get('catalog') catalog(@Req() r:any){return this.service.catalog(r.user);}
 @Get('versions/:id') version(@Req() r:any,@Param('id') id:string){return this.service.version(r.user,id);}
 @Get('versions/:id/book-pages/:page') async page(@Req() r:any,@Param('id') id:string,@Param('page') page:string,@Res() response:any){const version=await this.service.version(r.user,id),png=await bookPage(await syllabusBook({...version,indexOnly:true},'A4'),Number(page));response.set({'Content-Type':'image/png','Cache-Control':'private, no-store','X-Content-Type-Options':'nosniff'});response.send(png);}
 @Get('versions/:id/book-navigation') async navigation(@Req() r:any,@Param('id') id:string){const version=await this.service.version(r.user,id);return bookNavigation(await syllabusBook({...version,indexOnly:true},'A4'));}
 @Get('versions/:id/book') async book(@Req() r:any,@Param('id') id:string,@Query('size') size='A4',@Res() response:any){if(!['A4','A5'].includes(size))throw new BadRequestException('Choose A4 or A5 paper size.');const version=await this.service.version(r.user,id),data=await syllabusBook({...version,indexOnly:!!(version.content as any).studio},size as 'A4'|'A5');response.set({'Content-Type':'application/pdf','Content-Disposition':`attachment; filename="davi-syllabus-${version.label}-${size}.pdf"`,'Cache-Control':'private, no-store','X-Content-Type-Options':'nosniff'});response.send(data);}
 @Patch('versions/:id') saveVersion(@Req() r:any,@Param('id') id:string,@Body() body:unknown){return this.service.saveVersion(r.user,id,body);}
 @Post('versions/:id/duplicate') duplicate(@Req() r:any,@Param('id') id:string,@Body() body:unknown){return this.service.newVersion(r.user,id,body);}
 @Post('versions/:id/delete') deleteVersion(@Req() r:any,@Param('id') id:string,@Body() body:unknown){return this.service.deleteVersion(r.user,id,body);}
 @Post('versions/:id/transition') transition(@Req() r:any,@Param('id') id:string,@Body() body:unknown){return this.service.transition(r.user,id,body);}
 @Get('adoptions') adoptions(@Req() r:any,@Query('academicYearId') year?:string){return this.service.schoolList(r.user,year);}
 @Post('adoptions') adopt(@Req() r:any,@Body() body:unknown){return this.service.adopt(r.user,body);}
 @Get('adoptions/:id') detail(@Req() r:any,@Param('id') id:string){return this.service.schoolDetail(r.user,id);}
 @Patch('adoptions/:id') save(@Req() r:any,@Param('id') id:string,@Body() body:unknown){return this.service.saveAdoption(r.user,id,body);}
 @Post('adoptions/:id/approve') approve(@Req() r:any,@Param('id') id:string,@Body() body:unknown){return this.service.approveAdoption(r.user,id,body);}
 @Post('adoptions/:id/review') schoolReview(@Req() r:any,@Param('id') id:string,@Body() body:unknown){return this.service.submitSchoolReview(r.user,id,body);}
 @Post('adoptions/:id/customize') customize(@Req() r:any,@Param('id') id:string){return this.service.customize(r.user,id);}
 @Get('adoptions/:id/upgrade-preview') preview(@Req() r:any,@Param('id') id:string,@Query('versionId') v:string){return this.service.upgradePreview(r.user,id,v);}
 @Post('adoptions/:id/upgrade') upgrade(@Req() r:any,@Param('id') id:string,@Body() body:unknown){return this.service.upgrade(r.user,id,body);}
 @Post('adoptions/:id/proposals') propose(@Req() r:any,@Param('id') id:string,@Body() body:unknown){return this.service.propose(r.user,id,body);}
 @Post('adoptions/:id/proposals/:proposalId/accept') accept(@Req() r:any,@Param() p:any){return this.service.acceptProposal(r.user,p.id,p.proposalId);}
 @Post('adoptions/:id/programs') program(@Req() r:any,@Param('id') id:string,@Body() body:unknown){return this.service.createProgram(r.user,id,body);}
 @Get('adoptions/:id/coverage') coverage(@Req() r:any,@Param('id') id:string){return this.service.coverage(r.user,id);}
 @Get('adoptions/:id/observations') observations(@Req() r:any,@Param('id') id:string){return this.service.observations(r.user,id);}
 @Post('adoptions/:id/observations') record(@Req() r:any,@Param('id') id:string,@Body() body:unknown){return this.service.recordObservation(r.user,id,body);}
 @Get('resources') resourcesList(@Req() r:any,@Query() q:any){return this.resources.list(r.user,q);}
 @Post('resources') resourceCreate(@Req() r:any,@Body() body:unknown){return this.resources.create(r.user,body);}
 @Get('resources/:id') resource(@Req() r:any,@Param('id') id:string){return this.resources.get(r.user,id);}
 @Patch('resources/:id') resourceSave(@Req() r:any,@Param('id') id:string,@Body() body:unknown){return this.resources.save(r.user,id,body);}
 @Post('resources/:id/review') resourceReview(@Req() r:any,@Param('id') id:string,@Body() body:unknown){return this.resources.review(r.user,id,body);}
 @Post('resources/:id/publish') resourcePublish(@Req() r:any,@Param('id') id:string,@Body() body:unknown){return this.resources.publish(r.user,id,body);}
 @Post('resources/:id/revise') resourceRevise(@Req() r:any,@Param('id') id:string){return this.resources.revise(r.user,id);}
 @Get('jobs') history(@Req() r:any){return this.jobs.history(r.user);}
 @Post('jobs') enqueue(@Req() r:any,@Body() body:unknown){return this.jobs.enqueue(r.user,body);}
 @Get('jobs/:id') job(@Req() r:any,@Param('id') id:string){return this.jobs.get(r.user,id);}
 @Post('jobs/:id/retry') retry(@Req() r:any,@Param('id') id:string){return this.jobs.retry(r.user,id);}
 @Post('jobs/:id/cancel') cancel(@Req() r:any,@Param('id') id:string){return this.jobs.cancel(r.user,id);}
}
