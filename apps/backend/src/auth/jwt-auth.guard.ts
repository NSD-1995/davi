import { PLATFORM_ROLES } from '../platform/platform-permissions';
import {
  CanActivate,
  ExecutionContext,
  Injectable,
  ForbiddenException,
  UnauthorizedException,
} from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { PrismaService } from '../prisma/prisma.service';
import { currentSubscription, subscriptionState } from '../platform/subscription-rules';

@Injectable()
export class JwtAuthGuard implements CanActivate {
  constructor(
    private readonly jwtService: JwtService,
    private readonly prisma: PrismaService,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const req = context.switchToHttp().getRequest<any>();
    const authHeader = req.headers.authorization;

    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      throw new UnauthorizedException('Missing or invalid Authorization header');
    }

    const token = authHeader.replace('Bearer ', '').trim();

    try {
      const payload = this.jwtService.verify(token);
      const user = await this.prisma.user.findUnique({
        where: { id: payload.sub },
        include: {
          roles: { include: { role: true } },
          school: true,
        },
      });

      if (!user) {
        throw new UnauthorizedException('User not found');
      }

      if (user.status !== 'ACTIVE') throw new UnauthorizedException('User account is not active');
      if (payload.sv !== user.sessionVersion) throw new UnauthorizedException('Session revoked. Sign in again.');

      const requestPath = String(req.originalUrl ?? req.url ?? '').split('?')[0].replace(/^\/api\/v1/, '');
      const accountAccess = ['/auth/change-password', '/auth/me', '/platform-access'].includes(requestPath) || requestPath.startsWith('/platform-access/');
      let scopedSchoolId=user.schoolId,scopedSchoolStatus=user.school?.status;
      let enabledModules:string[]|undefined;
      // Parent identities can span schools; resolve the owned enrollment before applying access policy.
      const parentEnrollment=requestPath.match(/^\/parent\/enrollments\/([^/]+)/);
      let guardianEnrollmentId=parentEnrollment?decodeURIComponent(parentEnrollment[1]):undefined;
      if(!scopedSchoolId&&requestPath.startsWith('/engagement/')){
        const query=requestPath.match(/^\/engagement\/queries\/([^/]+)/);
        if(query){const row=await this.prisma.parentQuery.findFirst({where:{id:decodeURIComponent(query[1]),parent:{userId:user.id}},select:{enrollmentId:true}});if(!row)throw new ForbiddenException('Support conversation is unavailable.');guardianEnrollmentId=row.enrollmentId;}
        else if(req.body?.enrollmentId||req.query?.enrollmentId)guardianEnrollmentId=String(req.body?.enrollmentId||req.query?.enrollmentId);
      }
      if(!scopedSchoolId&&guardianEnrollmentId){
        const enrollment=await this.prisma.studentEnrollment.findFirst({where:{id:guardianEnrollmentId,student:{studentParents:{some:{status:'ACTIVE',canViewAcademics:true,parent:{userId:user.id}}}}},select:{schoolId:true,school:{select:{status:true}}}});
        if(!enrollment||!await this.prisma.parentSchoolMembership.findFirst({where:{schoolId:enrollment.schoolId,parent:{userId:user.id},status:'ACTIVE',verificationStatus:'VERIFIED'}}))throw new ForbiddenException('Active guardian membership is required for this enrollment.');
        scopedSchoolId=enrollment.schoolId;scopedSchoolStatus=enrollment.school.status;
      }
      if (user.mustChangePassword && !['/auth/change-password', '/auth/me'].includes(requestPath)) {
        throw new ForbiddenException('Password change required before accessing DAVI.');
      }
      if (scopedSchoolId && !accountAccess) {
        if ([req.params?.schoolId,req.query?.schoolId,req.body?.schoolId].some(id=>id && id!==scopedSchoolId)) throw new ForbiddenException('You can only access your own school.');
        if (scopedSchoolStatus !== 'ACTIVE') throw new ForbiddenException('School access is suspended. Contact DAVI support.');
        const subscription = await currentSubscription(this.prisma,scopedSchoolId);
        if (!subscription || !['TRIAL','ACTIVE','GRACE_PERIOD'].includes(subscriptionState(subscription))) throw new ForbiddenException('Subscription expired or inactive. Contact DAVI support.');
        const module = operationalModule(requestPath);
        enabledModules=Array.isArray(subscription.enabledModules)?subscription.enabledModules as string[]:[];
        if(guardianEnrollmentId&&!enabledModules.includes('parents'))throw new ForbiddenException('Your school subscription does not enable the parent portal.');
        if (module && !(Array.isArray(subscription.enabledModules) && subscription.enabledModules.includes(module))) throw new ForbiddenException(`Your subscription does not enable ${module}.`);
      }

      req.user = {
        ...user,
        enabledModules,
        roles: user.roles.filter(mapping=>mapping.schoolId===user.schoolId&&mapping.role.isActive&&(mapping.role.schoolId===null||mapping.role.schoolId===user.schoolId)&&(!user.schoolId||!PLATFORM_ROLES.includes(mapping.role.code as any))).map((userRole) => userRole.role.code.toLowerCase().replace(/_/g, '-')),
      };

      return true;
    } catch (error) {
      if (error instanceof ForbiddenException) throw error;
      throw new UnauthorizedException('Invalid or expired token');
    }
  }
}

export function operationalModule(path: string): string | undefined {
  const nested=path.match(/^\/schools\/[^/]+\/(students|teachers|parents|staff)(?:\/|$)/);
  if(nested)return nested[1];
  if(/\/homework(?:\/|$)/.test(path))return 'homework';
  if(/\/lesson-plans?(?:\/|$)/.test(path))return 'ai_lesson_plans';
  if(/\/assessments?(?:\/|$)/.test(path))return 'assessments';
  const root = path.split('/').filter(Boolean)[0];
  const modules: Record<string,string> = {students:'students','student-migration':'students',teachers:'teachers',staff:'staff',parents:'parents','student-admissions':'admissions',admissions:'admissions',attendance:'attendance',timetable:'timetable','period-templates':'timetable',curriculum:'ai_syllabus',syllabus:'ai_syllabus',ai:'ai_syllabus',exams:'assessments',assessments:'assessments',notifications:'communication',engagement:'communication',events:'communication',reports:'reports',classes:'academic',sections:'academic',subjects:'academic','academic-years':'academic','academic-workflow':'academic','class-workspace':'academic'};
  const aliases:Record<string,string>={'student-migrations':'students','enrollment-planning':'students','academic-programs':'academic','academic-ai-jobs':'school','syllabi':'ai_syllabus','school-operations':'attendance','teacher-cover':'timetable','timetable-planning':'timetable',parent:'parents',announcements:'communication'};
  return modules[root]||aliases[root]||'school';
}
