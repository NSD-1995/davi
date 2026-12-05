import { BadRequestException, ForbiddenException } from '@nestjs/common';

export const PRODUCT_MODULES = ['school', 'students', 'teachers', 'staff', 'parents', 'admissions', 'attendance', 'timetable', 'academic', 'ai_syllabus', 'ai_lesson_plans', 'homework', 'assessments', 'communication', 'reports', 'analytics'] as const;
export function pageNumber(value:unknown){const page=value===undefined?1:Number(value);if(!Number.isInteger(page)||page<1||page>1000000)throw new BadRequestException('Invalid page.');return page;}

export function dateOnly(value: unknown, label = 'date'): Date {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) throw new BadRequestException(`A valid ${label} is required.`);
  const result = new Date(`${value}T00:00:00.000Z`);
  if (!Number.isFinite(result.getTime()) || result.toISOString().slice(0, 10) !== value) throw new BadRequestException(`Invalid ${label}.`);
  return result;
}

// Valid through the final UTC calendar day; no dependency on a scheduler.
export function subscriptionState(row: any, now = new Date()): string {
  if (['SUSPENDED', 'CANCELLED'].includes(row.status)) return row.status;
  if (new Date(row.startDate) > now) return 'SCHEDULED';
  const end = row.endDate || row.currentPeriodEnd;
  if (!end) return 'EXPIRED';
  const boundary = new Date(end).getTime() + 86400000;
  if (now.getTime() < boundary) return row.status === 'TRIAL' ? 'TRIAL' : 'ACTIVE';
  if (now.getTime() < boundary + (row.graceDays || 0) * 86400000) return 'GRACE_PERIOD';
  return 'EXPIRED';
}

export function periodEnd(start: Date, frequency: string, custom?: string): Date {
  if (custom) {
    const end = dateOnly(custom, 'expiry date');
    if (end < start) throw new BadRequestException('Expiry must be on or after the start date.');
    return end;
  }
  const months: Record<string, number> = { MONTHLY: 1, QUARTERLY: 3, HALF_YEARLY: 6, YEARLY: 12 };
  if (frequency === 'TRIAL') return new Date(start.getTime() + 29 * 86400000);
  if (!months[frequency]) throw new BadRequestException('Custom validity requires an expiry date.');
  const next = new Date(Date.UTC(start.getUTCFullYear(), start.getUTCMonth() + months[frequency], 1));
  const last = new Date(Date.UTC(next.getUTCFullYear(), next.getUTCMonth() + 1, 0)).getUTCDate();
  next.setUTCDate(Math.min(start.getUTCDate(), last));
  return new Date(next.getTime() - 86400000);
}

export function moduleList(value: unknown): string[] {
  if (!Array.isArray(value) || value.some(v => typeof v !== 'string' || !PRODUCT_MODULES.includes(v as any))) throw new BadRequestException('Choose supported product modules.');
  return [...new Set(value)];
}

export function permissionModule(code:string):string|undefined {
 const rules:Array<[RegExp,string]>=[[/^students\.import|^STUDENT_|^ENROLLMENT_/,'students'],[/^PARENT_/,'parents'],[/^ADMISSIONS_/,'admissions'],[/^staff\.attendance|^staff\.leave|^ATTENDANCE_|^CLASS_ATTENDANCE/,'attendance'],[/^TIMETABLE_|^PERIOD_|^timetable\./,'timetable'],[/^ASSESSMENT_|^EXAM_|^MARKS_|^SUBJECT_MARKS/,'assessments'],[/^HOMEWORK_|^SUBJECT_HOMEWORK/,'homework'],[/^LESSON_PLAN_/,'ai_lesson_plans'],[/^NOTIFICATION_|^COMMUNICATION_|^EVENT_/,'communication'],[/^REPORT_/,'reports'],[/^STAFF_|^staff\./,'staff'],[/^CLASS_|^SECTION_|^SUBJECT_|^ACADEMIC_|^TEACHING_TEAM_/,'academic']];
 return rules.find(([pattern])=>pattern.test(code))?.[1];
}

export async function currentSubscription(db:any,schoolId:string,now=new Date()){
 const today=new Date(now);today.setUTCHours(0,0,0,0);
 const active=await db.schoolSubscription.findFirst({where:{schoolId,status:{not:'CANCELLED'},startDate:{lte:today}},orderBy:[{startDate:'desc'},{createdAt:'desc'}]});
 return active||db.schoolSubscription.findFirst({where:{schoolId,status:{not:'CANCELLED'},startDate:{gt:today}},orderBy:[{startDate:'asc'},{createdAt:'desc'}]});
}

export function subscriptionForDate(rows:any[],now=new Date()){
 const current=rows.filter(r=>r.status!=='CANCELLED'&&new Date(r.startDate)<=now).sort((a,b)=>new Date(b.startDate).getTime()-new Date(a.startDate).getTime()||new Date(b.createdAt).getTime()-new Date(a.createdAt).getTime());
 return current[0]||rows.filter(r=>r.status!=='CANCELLED').sort((a,b)=>new Date(a.startDate).getTime()-new Date(b.startDate).getTime())[0];
}

/** JWT-authenticated service calls carry current entitlements, independent of role bypasses. */
export function requireModule(user:any,module:string){
 if(user.schoolId&&Array.isArray(user.enabledModules)&&!user.enabledModules.includes(module))throw new ForbiddenException(`Your subscription does not enable ${module}.`);
}
export function workflowModule(action:string,body:any){return action==='PAPER'?(body?.kind==='HOMEWORK'?'homework':'assessments'):action==='ANALYZE'?'ai_syllabus':'ai_lesson_plans';}
export function permissionEnabled(code:string,modules:string[]){
 if(/^STAFF_/.test(code))return modules.includes('staff')||modules.includes('teachers');
 if(/^LESSON_PLAN_/.test(code))return ['academic','ai_syllabus','ai_lesson_plans'].some(m=>modules.includes(m));
 const module=permissionModule(code);return !module||modules.includes(module);
}
