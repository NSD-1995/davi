import { AuthRateGuard } from './auth-rate.guard';
import { jwtSecret } from './jwt-config';
import {OperationsAccessService} from './operations-access.service';
import { Global, Module } from '@nestjs/common';
import { JwtModule } from '@nestjs/jwt';
import { PrismaModule } from '../prisma/prisma.module';
import { AuthController } from './auth.controller';
import { AuthService } from './auth.service';
import { JwtAuthGuard } from './jwt-auth.guard';

@Global()
@Module({
  imports: [
    PrismaModule,
    JwtModule.register({
      secret: jwtSecret,
      signOptions: { expiresIn: '7d' },
    }),
  ],
  controllers: [AuthController],
  providers: [AuthRateGuard, OperationsAccessService, AuthService, JwtAuthGuard],
  exports: [OperationsAccessService, AuthService, JwtAuthGuard],
})
export class AuthModule {}
