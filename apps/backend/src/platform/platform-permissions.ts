export const PLATFORM_ROLES=['SUPER_ADMIN','PLATFORM_ADMIN','CURRICULUM_ADMIN','SUPPORT_ADMIN','READ_ONLY_ADMIN'] as const;
export const PLATFORM_GROUPS=['dashboard','schools','people','subscriptions','curriculum','notifications','support','users','settings','audit','health'] as const;
export const PEOPLE_PERMISSIONS=['statistics','students','parents','teachers','staff','administrators','contacts'].map(key=>`platform.people.${key}`);
export function platformPermission(path:string,method:string){
 const segment=path.replace(/^\/api\/v1/,'').split('?')[0].split('/').filter(Boolean)[1]||'';
 const group:Record<string,string>={overview:'dashboard',schools:'schools',plans:'subscriptions',subscriptions:'subscriptions','ai-usage':'curriculum','ai-configuration':'settings','ai-health':'health',notifications:'notifications',support:'support',users:'users',settings:'settings',audit:'audit',health:'health',invoices:'subscriptions',payments:'subscriptions'};
 return group[segment]?`platform.${group[segment]}.${method==='GET'?'view':'manage'}`:undefined;
}
