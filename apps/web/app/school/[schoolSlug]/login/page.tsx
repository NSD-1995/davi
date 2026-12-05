import LoginPage from '../../../login/page';
import { getPublicSchoolIdentity, schoolMetadata, siteOrigin } from '../../../../lib/school-metadata';

export async function generateMetadata({ params }: { params: Promise<{ schoolSlug: string }> }) {
  return schoolMetadata(await siteOrigin(), await getPublicSchoolIdentity((await params).schoolSlug), (await params).schoolSlug);
}

export default LoginPage;
