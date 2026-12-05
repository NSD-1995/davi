import { jwtSecret } from '../auth/jwt-config';
import { StudioWorkflowService } from './studio-workflow.service';
import { StudioWorkflowController } from './studio-workflow.controller';
import { CurriculumImportController } from './curriculum-import.controller';
import { Module } from '@nestjs/common';
import { JwtModule } from '@nestjs/jwt';
import { AiModule } from '../ai/ai.module';
import { WorkflowModule } from '../academic-workflow/workflow.module';
import { SyllabusModule } from '../syllabus/syllabus.module';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { CurriculumController } from './curriculum.controller';
import { CurriculumService } from './curriculum.service';
import { CurriculumJobsService } from './curriculum-jobs.service';
import { CurriculumResourcesService } from './curriculum-resources.service';
import { CurriculumExecutionService } from './curriculum-execution.service';
import { CurriculumMediaService } from './curriculum-media.service';
import { CurriculumMediaController } from './curriculum-media.controller';
import { ComfyImageProvider,PiperAudioProvider,WindowsSpeechAudioProvider,FfmpegVideoRenderer,PrivateAcademicStorage,IMAGE_PROVIDER,AUDIO_PROVIDER,VIDEO_RENDERER,ACADEMIC_MEDIA_STORAGE,localProvider } from './local-media.providers';
import { LocalMediaStorage } from '../school-experience/media-storage';
@Module({imports:[AiModule,WorkflowModule,SyllabusModule,JwtModule.register({secret:jwtSecret})],controllers:[StudioWorkflowController,CurriculumController,CurriculumMediaController,CurriculumImportController],providers:[StudioWorkflowService,CurriculumService,CurriculumJobsService,CurriculumResourcesService,CurriculumExecutionService,CurriculumMediaService,LocalMediaStorage,PrivateAcademicStorage,
 {provide:IMAGE_PROVIDER,useFactory:()=>localProvider('IMAGE_PROVIDER','comfyui',new ComfyImageProvider())},
 {provide:AUDIO_PROVIDER,useFactory:()=>process.env.AUDIO_PROVIDER==='windows-sapi'?new WindowsSpeechAudioProvider():localProvider('AUDIO_PROVIDER','piper',new PiperAudioProvider())},
 {provide:VIDEO_RENDERER,useFactory:()=>localProvider('VIDEO_PROVIDER','ffmpeg',new FfmpegVideoRenderer())},
 {provide:ACADEMIC_MEDIA_STORAGE,inject:[PrivateAcademicStorage],useFactory:(storage:PrivateAcademicStorage)=>localProvider('MEDIA_STORAGE_PROVIDER','local',storage)},JwtAuthGuard]})
export class CurriculumModule {}
