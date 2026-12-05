import { CanActivate, ExecutionContext, ForbiddenException, Injectable } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { PrismaService } from '../prisma/prisma.service';
import { PERMISSIONS_KEY } from './permissions.decorator';
import { PLATFORM_ROLES } from '../platform/platform-permissions';

@Injectable()
export class PermissionsGuard implements CanActivate {
  constructor(private readonly reflector: Reflector, private readonly prisma: PrismaService) {}

  async canActivate(context: ExecutionContext) {
    const required = this.reflector.getAllAndOverride<string[]>(PERMISSIONS_KEY, [context.getHandler(), context.getClass()]);
    if (!required?.length) return true;
    const req = context.switchToHttp().getRequest<any>();
    const user = req.user;
    if (!user) throw new ForbiddenException('Authenticated user is required.');
    const requestedSchoolId = req.params?.schoolId;
    if (requestedSchoolId && user.schoolId && requestedSchoolId !== user.schoolId) throw new ForbiddenException('You can only access your own school.');
    if (user.schoolId && required.some((permission) => permission.startsWith('platform.'))) throw new ForbiddenException('Platform permissions require a platform account.');
    const needed = [...required];
    if (req.body?.roleId !== undefined && required.some((permission) => ['STAFF_CREATE', 'STAFF_UPDATE'].includes(permission))) needed.push('ROLE_PERMISSION_MANAGE');
    const assignments = (await this.prisma.userRole.findMany({
      where: { userId: user.id, schoolId: user.schoolId || null, role: { isActive: true, OR: [{schoolId:user.schoolId || null},{schoolId:null}] } },
      include: { role: { include: { rolePermissions: { include: { permission: true } } } } },
    })).filter((item) => !user.schoolId || !(PLATFORM_ROLES as readonly string[]).includes(item.role.code));
    const roleCodes = assignments.map((item) => item.role.code);
    if ((!user.schoolId && roleCodes.includes('SUPER_ADMIN')) || (user.schoolId && roleCodes.includes('SCHOOL_ADMIN'))) return true;
    const granted = new Set(assignments.flatMap((item) => item.role.rolePermissions.map((mapping) => mapping.permission.code)));
    if (!needed.every((permission) => granted.has(permission))) throw new ForbiddenException(`Missing required permission: ${needed.join(', ')}`);
    return true;
  }
}
