import { jwtSecret } from '../auth/jwt-config';
import { Module } from '@nestjs/common';
import { JwtModule } from '@nestjs/jwt';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { PermissionsGuard } from '../auth/permissions.guard';
import { PrismaModule } from '../prisma/prisma.module';
import { SectionsController } from './sections.controller';
import { SectionsService } from './sections.service';

@Module({
  imports: [PrismaModule, JwtModule.register({ secret: jwtSecret, signOptions: { expiresIn: '7d' } })],
  controllers: [SectionsController],
  providers: [SectionsService, JwtAuthGuard, PermissionsGuard],
  exports: [SectionsService],
})
export class SectionsModule {}
