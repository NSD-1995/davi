import type { ReactNode } from 'react';
import { getPublicSchoolIdentity, schoolMetadata, siteOrigin } from '../../../../lib/school-metadata';

export async function generateMetadata({ params }: { params: Promise<{ schoolSlug: string }> }) {
  const school = await getPublicSchoolIdentity((await params).schoolSlug);
  return {
    ...schoolMetadata(await siteOrigin(), school, (await params).schoolSlug),
    title: school ? `${school.name} School Workspace` : 'School Workspace',
  };
}

export default function SchoolWorkspaceLayout({ children }: { children: ReactNode }) { return children; }
