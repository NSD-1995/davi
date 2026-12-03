import { Body, Controller, Get, Param, Post, Req, UseGuards, BadRequestException } from '@nestjs/common';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { PermissionsGuard } from '../auth/permissions.guard';
import { RequirePermissions } from '../auth/permissions.decorator';
import { WorkflowJobsService } from './workflow-jobs.service';
import { generatePaperSchema } from './workflow.dto';

@Controller('academic-ai-jobs') @UseGuards(JwtAuthGuard,PermissionsGuard)
export class WorkflowJobsController {
  constructor(private readonly jobs:WorkflowJobsService){}
  @Post('programs/:id/analyze') @RequirePermissions('LESSON_PLAN_MANAGE') analyze(@Req() r:any,@Param('id') id:string){return this.jobs.enqueue(r.user,id,'ANALYZE',{});}
  @Post('programs/:id/sessions/:sessionId/lesson') @RequirePermissions('LESSON_PLAN_MANAGE') lesson(@Req() r:any,@Param() p:any,@Body() body:any){return this.jobs.enqueue(r.user,p.id,'LESSON',{forceRegenerate:body?.forceRegenerate===true},p.sessionId);}
  @Post('programs/:id/sessions/:sessionId/activities') @RequirePermissions('LESSON_PLAN_MANAGE') activities(@Req() r:any,@Param() p:any){return this.jobs.enqueue(r.user,p.id,'ACTIVITY',{},p.sessionId);}
  @Post('programs/:id/homework') @RequirePermissions('HOMEWORK_MANAGE') homework(@Req() r:any,@Param('id') id:string,@Body() body:any){return this.paper(r.user,id,body,'HOMEWORK');}
  @Post('programs/:id/assessment') @RequirePermissions('EXAM_CREATE') assessment(@Req() r:any,@Param('id') id:string,@Body() body:any){return this.paper(r.user,id,body,'ASSESSMENT');}
  private paper(user:any,id:string,body:any,kind:string){const d=generatePaperSchema.safeParse({...body,kind});if(!d.success)throw new BadRequestException(d.error.flatten());return this.jobs.enqueue(user,id,'PAPER',d.data);}
  @Get('programs/:id') @RequirePermissions('LESSON_PLAN_VIEW') history(@Req() r:any,@Param('id') id:string){return this.jobs.history(r.user,id);}
  @Get(':id') get(@Req() r:any,@Param('id') id:string){return this.jobs.get(r.user,id);}
  @Post(':id/cancel') cancel(@Req() r:any,@Param('id') id:string){return this.jobs.cancel(r.user,id);}
  @Post(':id/retry') retry(@Req() r:any,@Param('id') id:string){return this.jobs.retry(r.user,id);}
}
