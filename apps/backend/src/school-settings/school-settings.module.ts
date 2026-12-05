import { jwtSecret } from '../auth/jwt-config';
import { Module } from '@nestjs/common';
import { PrismaModule } from '../prisma/prisma.module';
import { SchoolSettingsController } from './school-settings.controller';
import { SchoolSettingsService } from './school-settings.service';
import { JwtModule } from '@nestjs/jwt';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { PermissionsGuard } from '../auth/permissions.guard';

@Module({
  imports: [PrismaModule, JwtModule.register({ secret: jwtSecret, signOptions: { expiresIn: '7d' } })],
  controllers: [SchoolSettingsController],
  providers: [SchoolSettingsService, JwtAuthGuard, PermissionsGuard],
  exports: [SchoolSettingsService],
})
export class SchoolSettingsModule {}
