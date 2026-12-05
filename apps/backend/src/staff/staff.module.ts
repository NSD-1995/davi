import { jwtSecret } from '../auth/jwt-config';
import {StaffCategoryService} from './staff-category.service';
import { Module } from '@nestjs/common'; import { JwtModule } from '@nestjs/jwt'; import { JwtAuthGuard } from '../auth/jwt-auth.guard'; import { PermissionsGuard } from '../auth/permissions.guard'; import { PrismaModule } from '../prisma/prisma.module'; import { StaffController } from './staff.controller'; import { StaffService } from './staff.service';
@Module({ imports: [PrismaModule, JwtModule.register({ secret: jwtSecret, signOptions: { expiresIn: '7d' } })], controllers: [StaffController], providers: [StaffCategoryService,StaffService, JwtAuthGuard, PermissionsGuard], exports: [StaffService] })
export class StaffModule {}
