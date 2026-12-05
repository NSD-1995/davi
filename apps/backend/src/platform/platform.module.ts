import { PlatformRoleController } from './platform-role.controller';
import { PlatformPeopleController, PlatformPeopleService } from './platform-people';
import { AiModule } from '../ai/ai.module';
import { SchoolExperienceModule } from '../school-experience/school-experience.module';
import { PlatformAccessController } from './platform-access.controller';
import { jwtSecret } from '../auth/jwt-config';
import { Module } from '@nestjs/common'; import { JwtModule } from '@nestjs/jwt'; import { PrismaModule } from '../prisma/prisma.module'; import { JwtAuthGuard } from '../auth/jwt-auth.guard'; import { RolesGuard } from '../auth/roles.guard'; import { PlatformController } from './platform.controller'; import { PlatformService } from './platform.service';
@Module({imports:[AiModule,SchoolExperienceModule,PrismaModule,JwtModule.register({secret:jwtSecret,signOptions:{expiresIn:'7d'}})],controllers:[PlatformRoleController,PlatformPeopleController,PlatformController,PlatformAccessController],providers:[PlatformPeopleService,PlatformService,JwtAuthGuard,RolesGuard],exports:[PlatformService]}) export class PlatformModule{}
