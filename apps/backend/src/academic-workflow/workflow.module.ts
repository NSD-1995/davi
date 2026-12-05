import { jwtSecret } from '../auth/jwt-config';
import { Module } from '@nestjs/common';
import { JwtModule } from '@nestjs/jwt';
import { AiModule } from '../ai/ai.module';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { PermissionsGuard } from '../auth/permissions.guard';
import { WorkflowService } from './workflow.service';
import { WorkflowJobsService } from './workflow-jobs.service';
import { WorkflowJobsController } from './workflow-jobs.controller';
import { WorkflowController, ParentInsightsController } from './workflow.controller';

@Module({imports:[AiModule,JwtModule.register({secret:jwtSecret})],controllers:[WorkflowController,ParentInsightsController,WorkflowJobsController],providers:[WorkflowService,WorkflowJobsService,JwtAuthGuard,PermissionsGuard],exports:[WorkflowService,WorkflowJobsService]})
export class WorkflowModule {}
