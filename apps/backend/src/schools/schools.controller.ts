import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Patch,
  Post,
  UseGuards,
  Req,
} from '@nestjs/common';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { RequireRoles } from '../auth/roles.decorator';
import { RolesGuard } from '../auth/roles.guard';
import { RequirePermissions } from '../auth/permissions.decorator';
import { PermissionsGuard } from '../auth/permissions.guard';
import { SchoolsService } from './schools.service';
import {
  AddUserProfileOptionDto,
  CreateSchoolDto,
  CreateSchoolProfileOptionDto,
  UpdateSchoolDto,
  UpdateSchoolProfileOptionDto,
} from './schools.dto';

@Controller('schools')
export class SchoolsController {
  constructor(private readonly schoolsService: SchoolsService) {}

  @Get('me/profile')
  @UseGuards(JwtAuthGuard, PermissionsGuard)
  @RequirePermissions('SCHOOL_PROFILE_VIEW')
  findCurrent(@Req() req: any) {
    return this.schoolsService.findCurrent(req.user.schoolId);
  }

  @Patch('me/profile')
  @UseGuards(JwtAuthGuard, PermissionsGuard)
  @RequirePermissions('SCHOOL_PROFILE_UPDATE')
  updateCurrent(@Req() req: any, @Body() dto: UpdateSchoolDto) {
    return this.schoolsService.updateCurrent(req.user.schoolId, dto);
  }

  @Get('me/onboarding')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @RequireRoles('school-admin')
  onboardingState(@Req() req: any) {
    return this.schoolsService.onboardingState(req.user.schoolId);
  }

  @Post('me/onboarding/complete')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @RequireRoles('school-admin')
  completeOnboarding(@Req() req: any) {
    return this.schoolsService.completeOnboarding(req.user.schoolId, false);
  }

  @Post('me/onboarding/skip')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @RequireRoles('school-admin')
  skipOnboarding(@Req() req: any) {
    return this.schoolsService.completeOnboarding(req.user.schoolId, true);
  }

  @Post('me/onboarding/progress')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @RequireRoles('school-admin')
  onboardingProgress(@Req() req: any, @Body() body: { step?: number }) {
    return this.schoolsService.saveOnboardingProgress(req.user.schoolId, body?.step);
  }

  @Post('me/onboarding/resume')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @RequireRoles('school-admin')
  resumeOnboarding(@Req() req: any) {
    return this.schoolsService.resumeOnboarding(req.user.schoolId);
  }

  @Post('me/onboarding/welcome-shown')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @RequireRoles('school-admin')
  acknowledgeOnboardingWelcome(@Req() req: any) {
    return this.schoolsService.acknowledgeOnboardingWelcome(req.user.schoolId);
  }

  @Post()
  @UseGuards(JwtAuthGuard, RolesGuard)
  @RequireRoles('super-admin')
  create(@Req() req:any, @Body() dto: CreateSchoolDto) {
    return this.schoolsService.create(dto, req.user.id);
  }

  @Get()
  @UseGuards(JwtAuthGuard, RolesGuard)
  @RequireRoles('super-admin')
  findAll(@Req() req:any) {
    return this.schoolsService.findAll(req.query);
  }

  @Get('short-name-availability')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @RequireRoles('super-admin')
  shortNameAvailability(@Req() req: any) {
    return this.schoolsService.shortNameAvailability(String(req.query?.value || ''));
  }

  @Get(':id')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @RequireRoles('super-admin')
  findOne(@Param('id') id: string) {
    return this.schoolsService.findOne(id);
  }

  @Patch(':id')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @RequireRoles('super-admin')
  update(@Req() req:any,@Param('id') id: string, @Body() dto: UpdateSchoolDto) {
    return this.schoolsService.update(id, dto, req.user.id);
  }

  @Delete(':id')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @RequireRoles('super-admin')
  remove(@Param('id') id: string) {
    return this.schoolsService.remove(id);
  }

  @Get(':schoolId/students')
  @UseGuards(JwtAuthGuard, PermissionsGuard)
  @RequirePermissions('STUDENT_VIEW')
  findSchoolStudents(@Param('schoolId') schoolId: string) {
    return this.schoolsService.findSchoolStudents(schoolId);
  }

  @Get(':schoolId/teachers')
  @UseGuards(JwtAuthGuard, PermissionsGuard)
  @RequirePermissions('STAFF_VIEW')
  findSchoolTeachers(@Param('schoolId') schoolId: string) {
    return this.schoolsService.findSchoolTeachers(schoolId);
  }

  @Get(':schoolId/parents')
  @UseGuards(JwtAuthGuard, PermissionsGuard)
  @RequirePermissions('PARENT_VIEW')
  findSchoolParents(@Param('schoolId') schoolId: string) {
    return this.schoolsService.findSchoolParents(schoolId);
  }

  @Get(':schoolId/profile-options')
  @UseGuards(JwtAuthGuard, PermissionsGuard)
  @RequirePermissions('SCHOOL_PROFILE_VIEW')
  findProfileOptions(@Param('schoolId') schoolId: string) {
    return this.schoolsService.findProfileOptions(schoolId);
  }

  @Post(':schoolId/profile-options')
  @UseGuards(JwtAuthGuard, PermissionsGuard)
  @RequirePermissions('SCHOOL_PROFILE_UPDATE')
  createProfileOption(
    @Param('schoolId') schoolId: string,
    @Body() dto: CreateSchoolProfileOptionDto,
  ) {
    return this.schoolsService.createProfileOption(schoolId, dto);
  }

  @Patch(':schoolId/profile-options/:optionId')
  @UseGuards(JwtAuthGuard, PermissionsGuard)
  @RequirePermissions('SCHOOL_PROFILE_UPDATE')
  updateProfileOption(
    @Param('schoolId') schoolId: string,
    @Param('optionId') optionId: string,
    @Body() dto: UpdateSchoolProfileOptionDto,
  ) {
    return this.schoolsService.updateProfileOption(schoolId, optionId, dto);
  }

  @Delete(':schoolId/profile-options/:optionId')
  @UseGuards(JwtAuthGuard, PermissionsGuard)
  @RequirePermissions('SCHOOL_PROFILE_UPDATE')
  removeProfileOption(
    @Param('schoolId') schoolId: string,
    @Param('optionId') optionId: string,
  ) {
    return this.schoolsService.removeProfileOption(schoolId, optionId);
  }

  @Get(':schoolId/users/:userId/profile-options')
  @UseGuards(JwtAuthGuard, PermissionsGuard)
  @RequirePermissions('SCHOOL_PROFILE_VIEW')
  findUserProfileOptions(
    @Param('schoolId') schoolId: string,
    @Param('userId') userId: string,
  ) {
    return this.schoolsService.findUserProfileOptions(schoolId, userId);
  }

  @Post(':schoolId/users/:userId/profile-options')
  @UseGuards(JwtAuthGuard, PermissionsGuard)
  @RequirePermissions('SCHOOL_PROFILE_UPDATE')
  addUserProfileOption(
    @Param('schoolId') schoolId: string,
    @Param('userId') userId: string,
    @Body() dto: AddUserProfileOptionDto,
  ) {
    return this.schoolsService.addUserProfileOption(schoolId, userId, dto);
  }

  @Delete(':schoolId/users/:userId/profile-options/:optionId')
  @UseGuards(JwtAuthGuard, PermissionsGuard)
  @RequirePermissions('SCHOOL_PROFILE_UPDATE')
  removeUserProfileOption(
    @Param('schoolId') schoolId: string,
    @Param('userId') userId: string,
    @Param('optionId') optionId: string,
  ) {
    return this.schoolsService.removeUserProfileOption(schoolId, userId, optionId);
  }
}
