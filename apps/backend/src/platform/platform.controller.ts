import { SchoolExperienceService } from '../school-experience/school-experience.service';
import { FileInterceptor } from '@nestjs/platform-express';
import { Body, Controller, Get, Param, Post, Query, Req, UploadedFile, UseInterceptors, UseGuards } from '@nestjs/common';
import { JwtAuthGuard } from '../auth/jwt-auth.guard'; import { RolesGuard } from '../auth/roles.guard'; import { RequireRoles } from '../auth/roles.decorator'; import { PlatformService } from './platform.service';
@Controller('platform') @UseGuards(JwtAuthGuard,RolesGuard) @RequireRoles('super-admin')
export class PlatformController{constructor(private readonly s:PlatformService,private readonly experience:SchoolExperienceService){} @Get('overview')overview(){return this.s.overview()} @Get('ai-usage')aiUsage(){return this.s.aiUsage()} @Get('settings')settings(){return this.s.settings()} @Post('settings')saveSettings(@Req()r:any,@Body()d:any){return this.s.saveSettings(r.user.id,d.items)} @Get('plans')plans(){return this.s.plans()} @Get('users')users(){return this.s.users()} @Post('users')createUser(@Req()r:any,@Body()d:any){return this.s.createUser(d,r.user.id)} @Post('users/:id/status')setUserStatus(@Req()r:any,@Param('id')id:string,@Body()d:any){return this.s.setUserStatus(r.user.id,id,d.status)} @Post('users/:id/password-reset')resetUserPassword(@Req()r:any,@Param('id')id:string){return this.s.createPasswordReset(r.user.id,id)} @Get('schools/:id')school(@Param('id')id:string){return this.s.schoolDetail(id)} @Get('support')support(@Query()q:any){return this.s.supportTickets(q)} @Post('support/:id')updateSupport(@Req()r:any,@Param('id')id:string,@Body()d:any){return this.s.updateSupportTicket(r.user,id,d)} @Post('plans/seed')seed(){return this.s.seedPlans()} @Get('subscriptions')subscriptions(@Query()q:any){return this.s.subscriptions(q)} @Post('subscriptions')createSubscription(@Req()r:any,@Body()d:any){return this.s.createSubscription(d,r.user.id)} @Post('subscriptions/:id')updateSubscription(@Req()r:any,@Param('id')id:string,@Body()d:any){return this.s.updateSubscription(r.user.id,id,d)}
 @Post('schools/:id/logo')@UseInterceptors(FileInterceptor('file',{limits:{fileSize:5*1024*1024,files:1}}))logo(@Req()r:any,@Param('id')id:string,@UploadedFile()file:any){return this.experience.platformLogo(r.user,id,file)}
 @Post('schools/:id/admins/:userId/replace')replaceAdmin(@Req()r:any,@Param('id')id:string,@Param('userId')userId:string,@Body()d:any){return this.s.replaceSchoolAdmin(r.user.id,id,userId,d)}
 @Post('schools/:id/admins/:userId/reset')resetAdmin(@Req()r:any,@Param('id')id:string,@Param('userId')userId:string){return this.s.resetSchoolAdmin(r.user.id,id,userId)}
 @Post('schools/:id/programs')programs(@Req()r:any,@Param('id')id:string,@Body()d:any){return this.s.setPrograms(r.user.id,id,d)}
 @Post('schools/:id/status')schoolStatus(@Req()r:any,@Param('id')id:string,@Body()d:any){return this.s.setSchoolStatus(r.user.id,id,d)}
 @Get('audit')audit(@Query()q:any){return this.s.auditLogs(q)}
 @Get('ai-configuration')aiConfiguration(){return this.s.aiConfiguration()}
 @Post('ai-configuration')configureAi(@Req()r:any,@Body()d:any){return this.s.configureAi(r.user.id,d)}
 @Get('ai-health')aiHealth(){return this.s.testAi()}
 @Get('health')health(){return this.s.health()}
 @Get('notifications/configuration')notificationConfiguration(){return this.s.notificationConfiguration()}
 @Post('notifications/configuration')configureNotifications(@Req()r:any,@Body()d:any){return this.s.configureNotifications(r.user.id,d)}
 @Get('notifications')notifications(@Query()q:any){return this.s.notificationOverview(q)}
 @Post('notifications/templates')template(@Req()r:any,@Body()d:any){return this.s.saveNotificationTemplate(r.user.id,d)}
 @Post('notifications/templates/:id/test')testTemplate(@Req()r:any,@Param('id')id:string,@Body()d:any){return this.s.testTemplate(r.user.id,id,d)}
 @Post('notifications/announcements')announce(@Req()r:any,@Body()d:any){return this.s.announce(r.user.id,d)}
 @Post('notifications/:id/retry')retry(@Req()r:any,@Param('id')id:string){return this.s.retryNotification(r.user.id,id)}
 @Get('invoices')invoices(){return this.s.invoices()} @Post('payments')payment(@Req()r:any,@Body()d:any){return this.s.recordPayment(r.user.id,d)} @Post('payments/:id/verify')verify(@Req()r:any,@Param('id')id:string){return this.s.verifyPayment(r.user.id,id)}}
