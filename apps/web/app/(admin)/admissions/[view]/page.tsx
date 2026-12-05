import { notFound, redirect } from '../../../../lib/school-navigation';
import { AdmissionsWorkspace, type AdmissionsView } from '../../../../components/admissions-workspace';
export default async function Page({params}:{params:Promise<{view:string}>}){const {view}=await params;if(["decisions","joining"].includes(view))redirect("/admissions/applications");if(!["dashboard","enquiries","follow-ups","applications","decisions","joining","settings"].includes(view))notFound();return <AdmissionsWorkspace view={view as AdmissionsView}/>;}
