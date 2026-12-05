import { jwtSecret } from '../auth/jwt-config';
import { Module } from '@nestjs/common';
import { JwtModule } from '@nestjs/jwt';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { PermissionsGuard } from '../auth/permissions.guard';
import { PrismaModule } from '../prisma/prisma.module';
import { ClassSubjectsController, SchoolClassesController } from './classes.controller';
import { SchoolClassesService } from './classes.service';

@Module({
  imports: [PrismaModule, JwtModule.register({ secret: jwtSecret, signOptions: { expiresIn: '7d' } })],
  controllers: [SchoolClassesController, ClassSubjectsController],
  providers: [SchoolClassesService, JwtAuthGuard, PermissionsGuard],
  exports: [SchoolClassesService],
})
export class SchoolClassesModule {}
