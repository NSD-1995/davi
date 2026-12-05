export async function notificationConfiguration(db:any){
 const row=await db.platformSetting?.findUnique({where:{key:'notification_configuration'}});
 const saved=row?.value||{};
 const enabledChannels=Array.isArray(saved.enabledChannels)?saved.enabledChannels:['IN_APP',...(process.env.NOTIFICATION_EVENT_CHANNELS?.split(',').includes('EMAIL')?['EMAIL']:[])];
 const requested=Number(saved.retryLimit||process.env.NOTIFICATION_MAX_ATTEMPTS||3);
 const retryLimit=Number.isFinite(requested)?Math.trunc(requested):3;
 return {enabledChannels:enabledChannels.filter((c:any)=>['IN_APP','EMAIL'].includes(c)),retryLimit:Math.min(10,Math.max(1,retryLimit)),senderName:String(saved.senderName||'DAVI'),senderEmail:String(saved.senderEmail||'')};
}
