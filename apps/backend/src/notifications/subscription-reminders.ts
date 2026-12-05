import { notifySchoolAdmins } from './event-notifications';
import { currentSubscription,subscriptionState } from '../platform/subscription-rules';
export async function queueSubscriptionReminders(db:any,now=new Date()){
 const setting=await db.platformSetting.findUnique({where:{key:'subscription_defaults'}});
 const intervals=(setting?.value?.reminderDays||[14,7,1]).filter((n:any)=>Number.isInteger(n)&&n>=0&&n<=365);
 let cursor:string|undefined;
 const currentBySchool=new Map<string,string|undefined>();
 do {
  const rows=await db.schoolSubscription.findMany({where:{status:{notIn:['SUSPENDED','CANCELLED']},school:{status:'ACTIVE'}},orderBy:{id:'asc'},take:100,...(cursor?{cursor:{id:cursor},skip:1}:{})});
  for(const row of rows){
   if(!currentBySchool.has(row.schoolId))currentBySchool.set(row.schoolId,(await currentSubscription(db,row.schoolId,now))?.id);
   if(currentBySchool.get(row.schoolId)!==row.id)continue;
   const end=row.endDate||row.currentPeriodEnd;if(!end)continue;
   const remaining=Math.ceil((new Date(end).getTime()+86400000-now.getTime())/86400000),state=subscriptionState(row,now);
   if(state==='SCHEDULED'||(!intervals.includes(remaining)&&!['EXPIRED','GRACE_PERIOD'].includes(state)))continue;
   const event=['EXPIRED','GRACE_PERIOD'].includes(state)?'SUBSCRIPTION_EXPIRED':row.status==='TRIAL'?'TRIAL_EXPIRY_REMINDER':'SUBSCRIPTION_EXPIRY_REMINDER';
   const key=row.id+':'+new Date(end).toISOString().slice(0,10)+':'+(event==='SUBSCRIPTION_EXPIRED'?'expired':remaining);
   await db.$transaction(async(tx:any)=>notifySchoolAdmins(tx,row.schoolId,event,key,event==='SUBSCRIPTION_EXPIRED'?'Subscription expired':'Subscription expiry reminder','Review your school subscription validity and contact DAVI support if renewal is required.'));
  }
  cursor=rows.length===100?rows.at(-1).id:undefined;
 }while(cursor);
}
