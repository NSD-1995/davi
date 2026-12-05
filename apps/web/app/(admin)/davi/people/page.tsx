import { PlatformPeople } from '../../../../components/platform-people';
export default async function PeoplePage({searchParams}:{searchParams:Promise<{tab?:string}>}){const params=await searchParams;return <PlatformPeople initialTab={params.tab}/>;}
