import { jwtSecret } from '../auth/jwt-config';
import { Module } from '@nestjs/common';
import { JwtModule } from '@nestjs/jwt';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { PermissionsGuard } from '../auth/permissions.guard';
import { AcademicScopeService } from './academic-scope.service';
import { AiProviderService } from './ai-provider.service';
import { AiService } from './ai.service';
import { AiController } from './ai.controller';
import { AI_PROVIDER_TOKEN } from './providers/provider';
import { createProvider } from './providers/provider.factory';

@Module({
  imports:[JwtModule.register({secret:jwtSecret,signOptions:{expiresIn:'7d'}})],
  providers:[{provide:AI_PROVIDER_TOKEN,useFactory:()=>createProvider()},AcademicScopeService,AiProviderService,AiService,JwtAuthGuard,PermissionsGuard],
  controllers:[AiController],
  exports:[AcademicScopeService,AiProviderService],
})
export class AiModule {}
