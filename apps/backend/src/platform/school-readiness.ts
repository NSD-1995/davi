import { subscriptionForDate, subscriptionState } from './subscription-rules';

// Read-only evidence: readiness never grants access or changes school records.
export const readinessRelations = {
  users: { where: { roles: { some: { role: { code: 'SCHOOL_ADMIN', isActive: true } } } }, select: { id: true, status: true, mustChangePassword: true, lastLoginAt: true, roles: { select: { schoolId: true, role: { select: { code: true, isActive: true, schoolId: true } } } } } },
  academicYears: { where: { isCurrent: true, status: 'ACTIVE' }, take: 2, select: { id: true, name: true, _count: { select: { schoolClasses: { where: { status: 'ACTIVE' } } } } } },
  curriculumAdoptions: { where: { accessRevokedAt: null, status: { in: ['APPROVED', 'PUBLISHED'] } }, select: { academicYearId: true } },
};

export function schoolReadiness(school: any, now = new Date()) {
  const base = '/davi/schools/' + encodeURIComponent(school.id);
  const subscription = subscriptionForDate(school.subscriptions || [], now);
  const subscriptionStatus = subscription ? subscriptionState(subscription, now) : 'MISSING';
  const years = school.academicYears || [];
  const year = years.length === 1 ? years[0] : undefined;
  const adminActivated = school.users?.some((user: any) => user.status === 'ACTIVE' && !user.mustChangePassword && !!user.lastLoginAt && user.roles?.some((entry: any) => { const role = entry.role || entry; return role.code === 'SCHOOL_ADMIN' && role.isActive === true && role.schoolId === school.id && (!entry.role || entry.schoolId === school.id); }));
  const steps = [
    { id: 'access', label: 'School access active', complete: school.status === 'ACTIVE', detail: school.status === 'ACTIVE' ? 'The school workspace is active.' : 'Restore school access before launch.', owner: 'DAVI admin', href: base + '#school-management', action: 'Manage school access' },
    { id: 'programs', label: 'Educational programs selected', complete: !!school.programEntitlements?.length, detail: 'Select the educational programs this school offers.', owner: 'DAVI admin', href: base + '#school-management', action: 'Manage programs' },
    { id: 'subscription', label: 'Subscription valid', complete: ['ACTIVE', 'TRIAL', 'GRACE_PERIOD'].includes(subscriptionStatus), detail: subscriptionStatus === 'GRACE_PERIOD' ? 'Access is in its grace period. Arrange renewal.' : 'Current access: ' + subscriptionStatus.replaceAll('_', ' ').toLowerCase() + '.', owner: 'DAVI admin', href: '/davi/subscriptions?search=' + encodeURIComponent(school.name), action: 'Review subscription' },
    { id: 'administrator', label: 'Administrator activated', complete: !!adminActivated, detail: 'A school administrator must sign in and change the temporary password.', owner: 'School admin', href: base + '#administrators', action: 'Review administrator access' },
    { id: 'year', label: 'Current academic year configured', complete: !!year, detail: years.length > 1 ? 'More than one current year is selected. Ask the school administrator to resolve it.' : year ? year.name : 'The school administrator selects one active current academic year.', owner: 'School admin', href: '/school/' + encodeURIComponent(school.slug) + '/login', action: 'Open school login' },
    { id: 'classes', label: 'Classes configured', complete: !!year && year._count?.schoolClasses > 0, detail: 'At least one active class is required in the current academic year.', owner: 'School admin', href: '/school/' + encodeURIComponent(school.slug) + '/login', action: 'Open school login' },
    { id: 'curriculum', label: 'Curriculum adopted', complete: !!year && !!school.curriculumAdoptions?.some((adoption: any) => adoption.academicYearId === year.id && !adoption.accessRevokedAt && (!adoption.status || ['APPROVED', 'PUBLISHED'].includes(adoption.status))), detail: 'Approve or publish a school curriculum for the current academic year.', owner: 'DAVI / School admin', href: '/davi/curriculum-studio?tab=assignments&schoolId=' + encodeURIComponent(school.id), action: 'Review school distribution' },
    { id: 'onboarding', label: 'School onboarding completed', complete: school.onboarding?.status === 'COMPLETED', detail: school.onboarding?.status === 'SKIPPED' ? 'Setup was skipped. The school administrator can resume onboarding.' : 'The school administrator completes the guided setup.', owner: 'School admin', href: '/school/' + encodeURIComponent(school.slug) + '/login', action: 'Open school login' },
  ];
  const completed = steps.filter(step => step.complete).length;
  const blocked = !steps[0].complete || !steps[2].complete;
  return { status: blocked ? 'BLOCKED' : completed === steps.length ? 'READY' : 'NEEDS_SETUP', completed, total: steps.length, percent: Math.round(completed / steps.length * 100), subscriptionStatus, currentYear: year?.name || null, steps, nextStep: steps.find(step => !step.complete) || null };
}
