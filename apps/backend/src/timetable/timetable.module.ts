import { jwtSecret } from '../auth/jwt-config';
import {AcademicGroupSetupService} from './academic-group-setup.service';
import {CoverageService} from './coverage.service';
import {CoverageController} from './coverage.controller';
import {TimetableRulesService} from './timetable-rules.service';
import {TimetableRulesController} from './timetable-rules.controller';
import{Module}from'@nestjs/common';import{JwtModule}from'@nestjs/jwt';import{JwtAuthGuard}from'../auth/jwt-auth.guard';import{PermissionsGuard}from'../auth/permissions.guard';import{TimetableController}from'./timetable.controller';import{TimetableService}from'./timetable.service';import{TimetablePlanningController}from'./timetable-planning.controller';import{TimetablePlanningService}from'./timetable-planning.service';@Module({imports:[JwtModule.register({secret:jwtSecret,signOptions:{expiresIn:'7d'}})],controllers:[CoverageController,TimetableRulesController,TimetableController,TimetablePlanningController],providers:[AcademicGroupSetupService,CoverageService,TimetableRulesService,TimetableService,TimetablePlanningService,JwtAuthGuard,PermissionsGuard],exports:[CoverageService,TimetableRulesService,TimetableService,TimetablePlanningService]})export class TimetableModule{}
