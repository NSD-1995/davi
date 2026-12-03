'use client';
import { DaviSyllabusCatalogue } from './davi-syllabus-catalogue';

export function CurriculumStart({admin,catalog,yearName,onStart}:any){
 return <section className="card" style={{marginTop:16}}>
  <h2>{admin?'Set up your annual syllabus':'Your classroom syllabus'}</h2>
  {admin?<><p>No school syllabus has been configured for {yearName||'the selected academic year'}. Choose how to start:</p>
   <div className="form-grid three">
    <article className="preview" style={{padding:20}}><h3>School syllabus</h3><p>Upload your existing syllabus or enter your subjects and topics. Save a draft for review.</p><button className="button" onClick={()=>onStart('SCHOOL_OWNED')}>Set up school syllabus</button></article>
    <article className="preview" style={{padding:20}}><h3>DAVI syllabus</h3><p>Adopt an educator-reviewed, published DAVI syllabus for your classes.</p><button className="button secondary" disabled={!catalog.length} onClick={()=>onStart('DAVI_STANDARD')}>Choose DAVI syllabus</button>{!catalog.length&&<p>No DAVI syllabus has been published yet. DAVI sample drafts require educator review and publication in DAVI Curriculum Studio.</p>}</article>
    <article className="preview" style={{padding:20}}><h3>Customize DAVI syllabus</h3><p>Start with a published DAVI syllabus and add your school’s topics, languages and activities.</p><button className="button secondary" disabled={!catalog.length} onClick={()=>onStart('HYBRID')}>Create hybrid syllabus</button></article>
   </div></>:<p>No syllabus is currently visible for your assignments in {yearName||'this academic year'}. Ask your school administrator to configure the syllabus and map your class, section and subject. Teachers see curricula mapped to their assignments.</p>}
  <DaviSyllabusCatalogue catalog={catalog} canAdopt={admin} onAdopt={(id:string)=>onStart('DAVI_STANDARD',id)}/>
 </section>;
}
