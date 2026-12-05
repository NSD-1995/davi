'use client';
import type { ReactNode } from 'react';
import { usePathname, useRouter } from '../../lib/school-navigation';
import { useEffect } from 'react';
import { AppShell } from '../../components/app-shell';
import { LoadingState } from '../../components/ui';
import { isSuperAdmin, useAuth } from '../../lib/auth-context';

const routePermissions: Record<string, string> = { '/reports/analytics':'REPORT_VIEW', '/academics/announcements':'COMMUNICATION_VIEW', '/admissions/settings':'ADMISSIONS_SETTINGS_MANAGE', '/admissions':'ADMISSIONS_VIEW', '/students/import-migration':'students.import.view', '/students/upload':'ADMISSIONS_MANAGE', '/students/unassigned':'STUDENT_VIEW', '/students/allocation':'ENROLLMENT_ALLOCATE', '/students/transfers':'ENROLLMENT_MOVE', '/students/promotions':'ENROLLMENT_PROMOTE', '/academics/workspace': 'CLASS_VIEW', '/academics/groups': 'TIMETABLE_VIEW', '/academics/timetables': 'TIMETABLE_VIEW', '/academics/timetable-settings': 'TIMETABLE_VIEW', '/academics/period-templates': 'PERIOD_TEMPLATE_VIEW', '/school/profile': 'SCHOOL_PROFILE_VIEW', '/school/settings': 'SCHOOL_PROFILE_VIEW', '/academics/academic-years': 'ACADEMIC_YEAR_VIEW', '/academics/classes': 'CLASS_VIEW', '/academics/subjects': 'SUBJECT_VIEW', '/academics/ai-lesson-plans': 'LESSON_PLAN_VIEW', '/academics/academic-planner': 'LESSON_PLAN_VIEW', '/access/roles': 'ROLE_VIEW', '/people/staff': 'STAFF_VIEW', '/people/teachers': 'STAFF_VIEW', '/people/students': 'STUDENT_VIEW', '/people/parents': 'PARENT_VIEW' };

export default function AdminLayout({ children }: { children: ReactNode }) {
  const { session, loading, can } = useAuth();
  const path = usePathname();
  const router = useRouter();
  const required = Object.entries(routePermissions).find(([prefix]) => path === prefix || path.startsWith(`${prefix}/`))?.[1];
  const deniedPlatformRoute = Boolean(session && !isSuperAdmin(session) && path.startsWith('/davi/'));
  const wrongPlatformRoute = Boolean(session && isSuperAdmin(session) && !path.startsWith('/davi/'));
  useEffect(() => {
    if (!loading && session && wrongPlatformRoute) router.replace('/davi/dashboard');
    else if (!loading && session && required && !can(required)) router.replace('/forbidden');
  }, [can, loading, required, router, session, wrongPlatformRoute]);
  if (deniedPlatformRoute) return <div role="alert" className="screen-center">Platform administrator access required.</div>;
  if (loading || !session || session.user.mustChangePassword || wrongPlatformRoute || (required && !can(required))) return <div className="screen-center"><LoadingState label="Loading your workspace…" /></div>;
  // Activation is intentionally a focused transition before the full workspace shell appears.
  if (path === '/welcome' || path === '/onboarding') return <>{children}</>;
  return <AppShell>{children}</AppShell>;
}
