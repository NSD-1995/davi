'use client';
import { Suspense } from 'react';
import { useSearchParams } from 'next/navigation';
import { PlatformAiUsageWorkspace } from '../../../../components/platform-dashboard';
import { useAuth } from '../../../../lib/auth-context';
import { PlatformCurriculumAssignments } from '../../../../components/platform-curriculum-assignments';
import Studio from './book-studio';
export default function CurriculumWorkspace(){return <Suspense fallback={<p>Loading Curriculum Studio…</p>}><CurriculumOperations/></Suspense>;}
function CurriculumOperations(){const params=useSearchParams();const tab=params.get('tab')==='usage'?'usage':params.get('tab')==='assignments'?'assignments':'studio';const {session}=useAuth();return <><nav className="platform-tabs" aria-label="Curriculum operations"><a aria-current={tab==='studio'?'page':undefined} className={tab==='studio'?'active':''} href={'/davi/curriculum-studio?tab=studio'+(params.get('schoolId')?'&schoolId='+encodeURIComponent(params.get('schoolId')!):'')}>Library, syllabus and books</a><a aria-current={tab==='assignments'?'page':undefined} className={tab==='assignments'?'active':''} href={'/davi/curriculum-studio?tab=assignments'+(params.get('schoolId')?'&schoolId='+encodeURIComponent(params.get('schoolId')!):'')}>School distribution</a><a aria-current={tab==='usage'?'page':undefined} className={tab==='usage'?'active':''} href={'/davi/curriculum-studio?tab=usage'+(params.get('schoolId')?'&schoolId='+encodeURIComponent(params.get('schoolId')!):'')}>AI usage</a></nav>{tab==='studio'?<Studio/>:tab==='assignments'?<PlatformCurriculumAssignments token={session?.token} initialSchoolId={params.get('schoolId')||''}/>:<PlatformAiUsageWorkspace token={session?.token}/>}</>;}
