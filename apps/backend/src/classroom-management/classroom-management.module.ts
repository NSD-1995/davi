import { jwtSecret } from '../auth/jwt-config';
import { AnnouncementsController } from './announcements.controller';
import { AnnouncementsService } from './announcements.service';
import { Module } from '@nestjs/common';
import { JwtModule } from '@nestjs/jwt';
import { PrismaModule } from '../prisma/prisma.module';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { PermissionsGuard } from '../auth/permissions.guard';
import { ClassroomManagementController } from './classroom-management.controller';
import { ClassroomManagementService } from './classroom-management.service';
@Module({imports:[PrismaModule,JwtModule.register({secret:jwtSecret,signOptions:{expiresIn:'7d'}})],controllers:[ClassroomManagementController,AnnouncementsController],providers:[AnnouncementsService,ClassroomManagementService,JwtAuthGuard,PermissionsGuard]})
export class ClassroomManagementModule {}
