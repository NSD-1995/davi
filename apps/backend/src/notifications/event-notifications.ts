import { renderNotificationText } from './template-rendering';
import { notificationConfiguration } from './notification-configuration';
/** Safe operational event messages; credentials must never be included. */
export async function notifySchoolAdmins(tx:any,schoolId:string,event:string,key:string,title:string,message:string){
 const admins=await tx.user.findMany({where:{schoolId,status:'ACTIVE',roles:{some:{schoolId,role:{schoolId,code:'SCHOOL_ADMIN',isActive:true}}}},select:{id:true,firstName:true}});
 if(!admins.length)return;
 const template=await tx.notificationTemplate.findUnique({where:{code:event}});
 let values:any;
 if(template?.isActive){const [school,subscription]=await Promise.all([tx.school.findUnique({where:{id:schoolId}}),tx.schoolSubscription.findFirst({where:{schoolId,status:{not:'CANCELLED'}},orderBy:{createdAt:'desc'}})]);values={schoolName:school.name,expiryDate:(subscription?.endDate||subscription?.currentPeriodEnd)?.toISOString().slice(0,10)||'Not assigned',loginUrl:(process.env.FRONTEND_URL||'http://localhost:3000').replace(/\/$/,'')+'/school/'+school.slug+'/login'};}
 const channels=[...new Set((await notificationConfiguration(tx)).enabledChannels)];
 await tx.notification.createMany({data:admins.flatMap((r:any)=>channels.map(channel=>({schoolId,recipientId:r.id,dedupeKey:event+':'+key+':'+r.id+':'+channel,eventType:event,channel,title:values?renderNotificationText(template.subject,{...values,adminName:r.firstName}):title,message:values?renderNotificationText(template.body,{...values,adminName:r.firstName}):message,...(values?{templateId:template.id}:{})}))),skipDuplicates:true});
}

