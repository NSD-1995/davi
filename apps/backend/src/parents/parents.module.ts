import { jwtSecret } from '../auth/jwt-config';
import { Module } from '@nestjs/common';
import { ParentsController } from './parents.controller';
import { ParentPortalController } from './parent-portal.controller';
import { ParentsService } from './parents.service';
import { JwtModule } from '@nestjs/jwt';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { PermissionsGuard } from '../auth/permissions.guard';

@Module({
  imports: [JwtModule.register({ secret: jwtSecret, signOptions: { expiresIn: '7d' } })],
  controllers: [ParentsController, ParentPortalController],
  providers: [ParentsService, JwtAuthGuard, PermissionsGuard],
  exports: [ParentsService],
})
export class ParentsModule {}
