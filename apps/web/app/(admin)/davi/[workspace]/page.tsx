import { notFound, redirect } from 'next/navigation';
import { PlatformDashboard } from '../../../../components/platform-dashboard';

export default async function DaviWorkspacePage({params}:{params:Promise<{workspace:string}>}){
 const {workspace}=await params;
 const aliases:Record<string,string>={reports:'/davi/dashboard?tab=reports',users:'/davi/settings?tab=Account%20and%20Security',usage:'/davi/curriculum-studio?tab=usage',billing:'/davi/dashboard',payments:'/davi/dashboard',invoices:'/davi/dashboard',pricing:'/davi/dashboard'};
 if(aliases[workspace])redirect(aliases[workspace]);
 if(!['schools','subscriptions','notifications','support','settings'].includes(workspace))notFound();
 return <PlatformDashboard/>;
}
