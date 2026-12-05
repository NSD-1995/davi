import { Injectable, Logger, OnModuleDestroy, OnModuleInit } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { queueSubscriptionReminders } from './subscription-reminders';
import { notificationConfiguration } from './notification-configuration';

/** Processes the existing transactional Notification outbox across all modules. */
@Injectable()
export class NotificationProcessingService implements OnModuleInit, OnModuleDestroy {
  private timer?: ReturnType<typeof setInterval>;
  private running = false;
  private reminderAt = 0;
  private readonly logger = new Logger(NotificationProcessingService.name);
  constructor(private readonly db: PrismaService) {}
  onModuleInit() {
    if (process.env.NODE_ENV === 'test' || process.env.NOTIFICATION_WORKER_DISABLED === 'true') return;
    this.timer = setInterval(() => void this.tick().catch(() => this.logger.error('Notification processing unavailable. Check database connectivity.')), 10000);
    this.timer.unref();
  }
  onModuleDestroy() { if (this.timer) clearInterval(this.timer); }
  private async tick(){
    if(Date.now()-this.reminderAt>60000){await queueSubscriptionReminders(this.db);this.reminderAt=Date.now();}
    await this.process();
  }
  async process() {
    if (this.running) return;
    this.running = true;
    const db:any=this.db;
    try {
      const config=await notificationConfiguration(db);
      const now = new Date();
      await db.notificationDeliveryAttempt.updateMany({where:{status:'PROCESSING',createdAt:{lt:new Date(now.getTime()-120000)}},data:{status:'FAILED',failureReason:'Worker interrupted. Delivery will be retried with the same idempotency key.'}});
      await db.notification.updateMany({where:{status:'PROCESSING',lockedAt:{lt:new Date(now.getTime()-120000)},attempts:{gte:config.retryLimit}},data:{status:'FAILED',lockedAt:null,failureReason:'Delivery interrupted after the retry limit. An administrator may retry it.'}});
      await db.notification.updateMany({where:{status:'PROCESSING',lockedAt:{lt:new Date(now.getTime()-120000)},attempts:{lt:config.retryLimit}},data:{status:'PENDING',lockedAt:null}});
      const rows = await db.notification.findMany({where:{status:'PENDING',nextAttemptAt:{lte:now}},take:25,orderBy:{createdAt:'asc'}});
      for (const row of rows) {
        const claim = await db.$transaction(async(tx:any)=>{
          const claimed=await tx.notification.updateMany({where:{id:row.id,status:'PENDING',attempts:row.attempts},data:{status:'PROCESSING',lockedAt:new Date(),attempts:{increment:1}}});
          if(claimed.count)await tx.notificationDeliveryAttempt.create({data:{notificationId:row.id,number:row.attempts+1,status:'PROCESSING'}});
          return claimed;
        });
        if (!claim.count) continue;
        try {
          let externalId:string|undefined;
          if (row.channel === 'EMAIL') {
            const endpoint = process.env.NOTIFICATION_EMAIL_ENDPOINT;
            if (!endpoint) throw new Error('Email provider is not configured.');
            const recipient = row.recipientId && await db.user.findFirst({where:{id:row.recipientId,schoolId:row.schoolId,status:'ACTIVE'},select:{email:true}});
            if (!recipient) throw new Error('An active school recipient is required.');
            const response = await fetch(endpoint,{method:'POST',headers:{'Content-Type':'application/json','Idempotency-Key':row.id,...(process.env.NOTIFICATION_EMAIL_TOKEN?{Authorization:'Bearer '+process.env.NOTIFICATION_EMAIL_TOKEN}:{})},body:JSON.stringify({to:recipient.email,subject:row.title,text:row.message,...(config.senderEmail?{from:config.senderEmail}:{}),senderName:config.senderName}),signal:AbortSignal.timeout(30000)});
            if (!response.ok) throw new Error('Email provider rejected delivery.');
            const result:any=await response.json();
            if(typeof result.id!=='string'||!result.id.trim())throw new Error('Email provider did not acknowledge the message.');
            externalId=result.id.slice(0,200);
          } else if (row.channel !== 'IN_APP') throw new Error('Unsupported delivery channel.');
          await db.$transaction(async(tx:any)=>{
            await tx.notificationDeliveryAttempt.update({where:{notificationId_number:{notificationId:row.id,number:row.attempts+1}},data:{status:'SENT',providerMessageId:externalId}});
            await tx.notification.update({where:{id:row.id},data:{status:'SENT',sentAt:new Date(),lockedAt:null,failureReason:null,providerMessageId:externalId}});
          });
        } catch (error) {
          const attempts=row.attempts+1;
          const max=config.retryLimit;
          const failureReason=row.channel==='EMAIL'?(process.env.NOTIFICATION_EMAIL_ENDPOINT?'Email delivery failed. Check provider availability.':'Email provider is not configured.'):'Unsupported channel or processing failure.';
          await db.$transaction(async(tx:any)=>{
            await tx.notificationDeliveryAttempt.update({where:{notificationId_number:{notificationId:row.id,number:attempts}},data:{status:'FAILED',failureReason}});
            await tx.notification.update({where:{id:row.id},data:{status:attempts>=max?'FAILED':'PENDING',lockedAt:null,failureReason,nextAttemptAt:new Date(Date.now()+Math.min(3600000,60000*2**attempts))}});
          });
        }
      }
    } finally { this.running=false; }
  }
}
