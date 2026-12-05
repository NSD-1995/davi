import { Optional } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { platformPermission, PLATFORM_ROLES } from '../platform/platform-permissions';
import {
  CanActivate,
  ExecutionContext,
  Injectable,
  ForbiddenException,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { ROLES_KEY } from './roles.decorator';

@Injectable()
export class RolesGuard implements CanActivate {
  constructor(private readonly reflector: Reflector, @Optional() private readonly prisma?: PrismaService) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const requiredRoles = this.reflector.getAllAndOverride<string[]>(ROLES_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);

    if (!requiredRoles || requiredRoles.length === 0) {
      return true;
    }

    const req = context.switchToHttp().getRequest<{ user?: { id?:string; roles?: string[]; schoolId?: string }; originalUrl?:string; url?:string; method:string }>();
    const userRoles = req.user?.roles ?? [];

    const hasRole = requiredRoles.some((role) => userRoles.includes(role) && (role !== 'super-admin' || !req.user?.schoolId));

    if (!hasRole && requiredRoles.includes('super-admin') && req.user?.id && !req.user.schoolId && this.prisma) {
      const path=String(req.originalUrl||req.url||'');
      const permission=platformPermission(path,req.method);
      // Owner account mutations and financial compatibility APIs remain owner-only.
      if(path.replace(/^\/api\/v1/,'').startsWith('/platform/') && permission && !/\/platform\/(users|payments|invoices)(?:\/|$)/.test(path)) {
        const assignments=await this.prisma.userRole.findMany({where:{userId:req.user!.id,schoolId:null,role:{schoolId:null,isActive:true,code:{in:[...PLATFORM_ROLES]}}},include:{role:{include:{rolePermissions:{include:{permission:true}}}}}});
        if(assignments.some(r=>r.role.rolePermissions.some(p=>p.permission.code===permission)))return true;
      }
    }
    if (!hasRole) {
      throw new ForbiddenException(
        `Access denied. Required role: ${requiredRoles.join(' or ')}`,
      );
    }

    return true;
  }
}
