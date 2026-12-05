import { currentSubscription, subscriptionState, requireModule, workflowModule } from '../platform/subscription-rules';
import { BadRequestException, ConflictException, Injectable, Logger, NotFoundException, OnModuleDestroy, OnModuleInit } from '@nestjs/common';
import { createHash } from 'crypto';
import { PrismaService } from '../prisma/prisma.service';
import { AiProviderService, setting } from '../ai/ai-provider.service';
import { WorkflowService } from './workflow.service';

export type WorkflowAction = 'ANALYZE' | 'LESSON' | 'PAPER' | 'ACTIVITY';
@Injectable()
export class WorkflowJobsService implements OnModuleInit, OnModuleDestroy {
  private readonly logger=new Logger(WorkflowJobsService.name);
  private timer?:ReturnType<typeof setInterval>;
  private running=false;
  private readonly handlers=new Map<string,(job:any,user:any)=>Promise<any>>();
  registerHandler(feature:string,handler:(job:any,user:any)=>Promise<any>){if(feature==='WORKFLOW_JOB'||this.handlers.has(feature))throw new Error('Duplicate AI queue handler.');this.handlers.set(feature,handler);}
  async enqueueTask(user:any,feature:string,input:any){
    requireModule(user,'ai_syllabus');
    if(!this.handlers.has(feature))throw new BadRequestException('Generation handler is unavailable.');
    const config=this.provider.configuration,schoolId=user.schoolId||null;
    const cacheKey=createHash('sha256').update(JSON.stringify({schoolId,userId:user.id,feature,input,config,prompt:'curriculum-studio-v1'})).digest('hex');
    return this.db.$transaction(async tx=>{
      await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${(schoolId||'DAVI_GLOBAL')+':curriculum-jobs'}))`;
      const existing=await tx.aiGeneration.findFirst({where:{schoolId,userId:user.id,feature,cacheKey,generationStatus:{in:['PENDING','PROCESSING']}}});if(existing)return this.summary(existing);
      const count=await tx.aiGeneration.count({where:{schoolId,feature,createdAt:{gte:new Date(Date.now()-86400000)}}});if(count>=(schoolId?setting('AI_SCHOOL_DAILY_LIMIT',100,1,10000):setting('AI_STUDIO_DAILY_LIMIT',1000,1,50000)))throw new ConflictException('Daily curriculum generation limit reached. Configure AI_STUDIO_DAILY_LIMIT for larger platform batches.');
      return this.summary(await tx.aiGeneration.create({data:{schoolId,userId:user.id,feature,...config,promptVersion:'curriculum-studio-v1',schemaVersion:'1',generationStatus:'PENDING',status:'DRAFT',input,output:{},cacheKey}}));
    });
  }
  constructor(private readonly db:PrismaService,private readonly workflow:WorkflowService,private readonly provider:AiProviderService){}
  onModuleInit(){this.timer=setInterval(()=>void this.tick().catch(()=>this.logger.error('Academic AI queue processing failed. Check database availability.')),1000);this.timer.unref();}
  onModuleDestroy(){if(this.timer)clearInterval(this.timer);}
  async enqueue(user:any,programId:string,action:WorkflowAction,body:any,sessionId?:string){
    requireModule(user,workflowModule(action,body));
    const program=await this.workflow.get(user,programId);
    if(action!=='ANALYZE'&&program.status!=='APPROVED')throw new ConflictException('Approve the curriculum before generating downstream content.');
    const config=this.provider.configuration;
    const input={programId,action,body:body||{},sessionId:sessionId||null,revision:program.revision};
    const cacheKey=createHash('sha256').update(JSON.stringify({schoolId:user.schoolId,userId:user.id,input,config,prompt:'workflow-job-v1'})).digest('hex');
    return this.db.$transaction(async tx=>{
      await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${user.schoolId+':academic-ai-jobs'}))`;
      const duplicate=await tx.aiGeneration.findFirst({where:{schoolId:user.schoolId,userId:user.id,feature:'WORKFLOW_JOB',cacheKey,generationStatus:{in:['PENDING','PROCESSING']}}});
      if(duplicate)return this.summary(duplicate);
      const count=await tx.aiGeneration.count({where:{schoolId:user.schoolId,feature:'WORKFLOW_JOB',createdAt:{gte:new Date(Date.now()-86400000)}}});
      if(count>=setting('AI_SCHOOL_DAILY_LIMIT',100,1,10000))throw new ConflictException('School daily AI request limit reached.');
      const job=await tx.aiGeneration.create({data:{schoolId:user.schoolId,userId:user.id,feature:'WORKFLOW_JOB',...config,promptVersion:'workflow-job-v1',generationStatus:'PENDING',input,output:{},cacheKey}});
      return this.summary(job);
    });
  }
  private summary(job:any){return {id:job.id,action:(job.input as any)?.action,provider:job.provider,model:job.model,status:job.generationStatus,error:job.error,createdAt:job.createdAt,finishedAt:job.finishedAt,durationMs:job.durationMs,output:job.output};}
  private async owned(user:any,id:string){const job=await this.db.aiGeneration.findFirst({where:{id,schoolId:user.schoolId,userId:user.id,feature:'WORKFLOW_JOB'}});if(!job)throw new NotFoundException('Generation request not found.');requireModule(user,workflowModule((job.input as any)?.action,(job.input as any)?.body));return job;}
  async get(user:any,id:string){return this.summary(await this.owned(user,id));}
  async history(user:any,programId:string){await this.workflow.get(user,programId);return (await this.db.aiGeneration.findMany({where:{schoolId:user.schoolId,userId:user.id,feature:'WORKFLOW_JOB',input:{path:['programId'],equals:programId}},orderBy:{createdAt:'desc'},take:30})).filter(j=>!user.schoolId||!Array.isArray(user.enabledModules)||user.enabledModules.includes(workflowModule((j.input as any)?.action,(j.input as any)?.body))).map(j=>this.summary(j));}
  async cancel(user:any,id:string){await this.owned(user,id);const result=await this.db.aiGeneration.updateMany({where:{id,generationStatus:'PENDING'},data:{generationStatus:'FAILED',error:'Cancelled before processing.',finishedAt:new Date()}});if(!result.count)throw new ConflictException('Only queued requests can be cancelled. Processing requests must finish or time out.');return this.get(user,id);}
  async retry(user:any,id:string){const job=await this.owned(user,id);if(job.generationStatus!=='FAILED')throw new BadRequestException('Only failed requests can be retried.');const input=job.input as any;return this.enqueue(user,input.programId,input.action,input.body,input.sessionId||undefined);}
  async tick(){
    if(this.running)return;this.running=true;
    try{
      // A transaction-level advisory lock limits this durable worker across backend replicas.
      await this.db.$transaction(async tx=>{
        const lock=await tx.$queryRaw<Array<{locked:boolean}>>`SELECT pg_try_advisory_xact_lock(78239144) AS locked`;
        if(!lock[0]?.locked)return;
        // A crashed process leaves PROCESSING behind; fail it visibly rather than silently rerun a mutation.
        const features=['WORKFLOW_JOB',...this.handlers.keys()];
        await this.db.aiGeneration.updateMany({where:{feature:{in:features},generationStatus:'PROCESSING'},data:{generationStatus:'FAILED',error:'Worker interrupted. Review content and retry.',finishedAt:new Date()}});
        const job=await this.db.aiGeneration.findFirst({where:{feature:{in:features},generationStatus:'PENDING'},orderBy:{createdAt:'asc'}});
        if(!job)return;
        const claimed=await this.db.aiGeneration.updateMany({where:{id:job.id,generationStatus:'PENDING'},data:{generationStatus:'PROCESSING',startedAt:new Date()}});
        if(!claimed.count)return; // Cancellation may have won after the queue read.
        const started=Date.now(),input=job.input as any;
        try{
          const user=await tx.user.findFirst({where:{id:job.userId,schoolId:job.schoolId,status:'ACTIVE'},include:{roles:{where:{schoolId:job.schoolId,role:{isActive:true,OR:[{schoolId:job.schoolId},{schoolId:null}]}},include:{role:{include:{rolePermissions:{include:{permission:true}}}}}}}});
          if(!user)throw new Error('Generation owner is no longer in this school.');
          const roles=user.roles.map(r=>r.role.code),grants=new Set(user.roles.flatMap(r=>r.role.rolePermissions.map(p=>p.permission.code)));
          const required=input.action==='PAPER'?(input.body?.kind==='HOMEWORK'?'HOMEWORK_MANAGE':'EXAM_CREATE'):'LESSON_PLAN_MANAGE';
          if(job.feature==='WORKFLOW_JOB'&&!roles.includes('SCHOOL_ADMIN')&&!grants.has(required))throw new Error('Generation permission was revoked.');
          let enabledModules:string[]|undefined;
          if(job.schoolId){
            const school=await tx.school.findUnique({where:{id:job.schoolId},select:{status:true}});
            if(school?.status!=='ACTIVE')throw new Error('School access is suspended.');
            const subscription=await currentSubscription(tx,job.schoolId);
            if(!subscription||!['ACTIVE','TRIAL','GRACE_PERIOD'].includes(subscriptionState(subscription)))throw new Error('Subscription expired or inactive.');
            enabledModules=Array.isArray(subscription.enabledModules)?subscription.enabledModules as string[]:[];
          }
          const actor={...user,roles,enabledModules};
          requireModule(actor,job.feature==='WORKFLOW_JOB'?workflowModule(input.action,input.body):'ai_syllabus');
          if(job.feature!=='WORKFLOW_JOB'){
            const handler=this.handlers.get(job.feature);if(!handler)throw new BadRequestException('Generation handler is unavailable.');
            const output=await handler(job,actor);
            await this.db.aiGeneration.update({where:{id:job.id},data:{generationStatus:'COMPLETED',output:output||{},durationMs:Date.now()-started,finishedAt:new Date()}});return;
          }
          const current=await this.workflow.get(actor,input.programId);
          if(current.revision!==input.revision)throw new ConflictException('Program changed while queued. Retry using the latest content.');
          let output:any;
          switch(input.action){
            case 'ANALYZE': output=await this.workflow.analyze(actor,input.programId);break;
            case 'LESSON': output=await this.workflow.generateLesson(actor,input.programId,input.sessionId,!!input.body?.forceRegenerate);break;
            case 'PAPER': output=await this.workflow.generatePaper(actor,input.programId,input.body);break;
            case 'ACTIVITY': output=await this.workflow.generateActivities(actor,input.programId,input.sessionId);break;
            default: throw new BadRequestException('Unknown academic generation action.');
          }
          await this.db.aiGeneration.update({where:{id:job.id},data:{generationStatus:'COMPLETED',output:output||{},durationMs:Date.now()-started,finishedAt:new Date()}});
        }catch(error){
          const message=error instanceof Error?error.message:'Academic generation failed.';
          await this.db.aiGeneration.update({where:{id:job.id},data:{generationStatus:'FAILED',error:message.slice(0,500),durationMs:Date.now()-started,finishedAt:new Date()}});
        }
      },{timeout:setting('AI_REQUEST_TIMEOUT_MS',120000,100,600000)*6+30000,maxWait:5000});
    }finally{this.running=false;}
  }
}

