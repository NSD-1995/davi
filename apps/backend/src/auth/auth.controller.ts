import { AuthRateGuard } from './auth-rate.guard';
import { Body, Controller, Get, Post, Req, UseGuards } from '@nestjs/common';
import { RolesGuard } from './roles.guard';
import { RequireRoles } from './roles.decorator';
import { JwtAuthGuard } from './jwt-auth.guard';
import { AuthService } from './auth.service';
import { ChangePasswordDto, CompletePlatformPasswordResetDto, LoginDto, RegisterDto } from './auth.dto';

@Controller('auth')
export class AuthController {
  constructor(private readonly authService: AuthService) {}

  @Post('register')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @RequireRoles('super-admin')
  register(@Body() dto: RegisterDto) {
    return this.authService.register(dto);
  }

  @Post('login')
  @UseGuards(AuthRateGuard)
  login(@Body() dto: LoginDto) {
    return this.authService.login(dto);
  }

  @Post('change-password')
  @UseGuards(JwtAuthGuard)
  changePassword(@Req() req: any, @Body() dto: ChangePasswordDto) {
    return this.authService.changePassword(req.user.id, dto);
  }

  @Post('platform/reset-password')
  @UseGuards(AuthRateGuard)
  completePlatformPasswordReset(@Body() dto: CompletePlatformPasswordResetDto) {
    return this.authService.completePlatformPasswordReset(dto);
  }

  @Get('me')
  @UseGuards(JwtAuthGuard)
  me(@Req() req: any) {
    return this.authService.me(req.user.id);
  }
}
