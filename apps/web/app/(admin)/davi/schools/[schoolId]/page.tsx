import { PlatformSchoolDetail } from '../../../../../components/platform-school-detail';
export default async function PlatformSchoolDetailPage({searchParams}:{searchParams:Promise<{tab?:string}>}){const params=await searchParams;return <PlatformSchoolDetail initialTab={params.tab}/>;}
