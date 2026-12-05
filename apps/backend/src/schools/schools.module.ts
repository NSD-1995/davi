import { jwtSecret } from '../auth/jwt-config';
import { Module } from '@nestjs/common';
import { JwtModule } from '@nestjs/jwt';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { RolesGuard } from '../auth/roles.guard';
import { PermissionsGuard } from '../auth/permissions.guard';
import { PrismaModule } from '../prisma/prisma.module';
import { SchoolsController } from './schools.controller';
import { SchoolsService } from './schools.service';
import { SchoolOnboardingService } from './school-onboarding.service';

@Module({
  imports: [
    PrismaModule,
    JwtModule.register({
      secret: jwtSecret,
      signOptions: { expiresIn: '7d' },
    }),
  ],
  controllers: [SchoolsController],
  providers: [SchoolsService, SchoolOnboardingService, JwtAuthGuard, RolesGuard, PermissionsGuard],
  exports: [SchoolsService],
})
export class SchoolsModule {}
