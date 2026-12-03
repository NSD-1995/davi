import { ServiceUnavailableException } from '@nestjs/common';
import { existsSync } from 'fs';
import { resolve as resolvePath } from 'path';
import { subjectStyle } from './subject-book-styles';
import { renderTopicPage } from './book-page-layout';
import { contentSchema,flatten,parse } from './curriculum.dto';
const PDFDocument=require('pdfkit');

/** Print the persisted syllabus snapshot; exporting never invokes an AI provider. */
export async function syllabusBook(version:any,size:'A4'|'A5'='A4'):Promise<Buffer>{
 const content=parse(contentSchema,version.content),subjects=content.categories.flatMap(c=>c.domains.flatMap(d=>d.subjects.map(s=>({category:c,domain:d,subject:s})))),topics=flatten(content);
 const configured=process.env.SYLLABUS_PDF_FONT,font=configured||(existsSync('C:/Windows/Fonts/Nirmala.ttc')?'C:/Windows/Fonts/Nirmala.ttc':'');
 if(!font&&/[\u0250-\uFFFF]/.test(JSON.stringify(content)))throw new ServiceUnavailableException('Configure SYLLABUS_PDF_FONT with a Unicode font before exporting this syllabus.');
 const title=version.bookTitle||content.title;
 const indexOnly=version.indexOnly||version.bookType==='CURRICULUM_INDEX',childEdition=['STUDENT_LEARNING','STUDENT_ACTIVITY'].includes(version.bookType);
 const small=size==='A5',left=small?44:60,right=small?36:48,top=small?40:54,bottom=48,body=childEdition?(small?13:16):(small?9:10.5);
 return new Promise((resolve,reject)=>{
  const doc=new PDFDocument({size,margins:{left,right,top,bottom},bufferPages:true,info:{Title:title,Author:'DAVI',Subject:'Subject-wise syllabus and teaching guide'}}),chunks:Buffer[]=[];
  doc.on('data',(c:Buffer)=>chunks.push(c));doc.on('end',()=>resolve(Buffer.concat(chunks)));doc.on('error',reject);
  try{
   if(font){doc.registerFont('body',font,process.env.SYLLABUS_PDF_FONT_FAMILY||(font.toLowerCase().endsWith('nirmala.ttc')?'NirmalaUI':undefined));doc.font('body');}else doc.font('Helvetica');
   const width=()=>doc.page.width-left-right;
   const space=(height:number)=>{if(doc.y+height>doc.page.height-bottom)doc.addPage();};
   const text=(value:string,point=body,color='#273746')=>{doc.fontSize(point);space(Math.min(100,doc.heightOfString(String(value),{width:width(),lineGap:3})));doc.fillColor(color).text(String(value),left,doc.y,{width:width(),lineGap:3});doc.moveDown(.2);};
   const heading=(value:string,level=1)=>{space(level===1?80:level===2?55:35);doc.moveDown(.25);text(value,level===1?(small?19:24):level===2?Math.max(body+2,small?13:15):body+1,'#123f52');};
   const list=(label:string,items:string[])=>{if(!items?.length)return;heading(label,3);for(const item of items)text('• '+item);};
   const pageNumber=()=>doc.bufferedPageRange().count;
   const logo=process.env.DAVI_BRAND_LOGO||resolvePath(__dirname,'../../../web/public/icons/davi-180.png');if(existsSync(logo)){doc.image(logo,left,top,{width:34,height:34});doc.fontSize(10).fillColor('#08756c').text('DAVI EARLY LEARNING SERIES',left+46,top+10,{width:width()-46});doc.y=top+58;}else text('DAVI  /  EARLY LEARNING SERIES',10,'#08756c');doc.moveDown(1);
   text(title,title.length>90?20:small?28:34,'#123f52');doc.moveDown();
   text(content.categories.map(c=>c.label).join(' · '),small?15:19,'#08756c');
   text(content.categories.map(c=>`${c.ageRange.minMonths/12}–${c.ageRange.maxMonths/12} years`).join(' · '));text(content.methodologies.find(m=>m.code===content.methodology)?.label||content.methodology);text(version.bookLanguage||content.languages.join(' · '));
   const typeLabels:Record<string,string>={STUDENT_LEARNING:'Student Learning Book',STUDENT_ACTIVITY:'Activity Workbook',TEACHER_HANDBOOK:'Teacher Handbook',ASSESSMENT_GUIDE:'Assessment & Observation Guide'};
   text(indexOnly?'Curriculum Index':typeLabels[version.bookType]||'Syllabus & Teaching Guide',small?13:16);if(version.bookEdition)text('Academic edition '+version.bookEdition);text('Version '+version.label+' · '+(version.status==='PUBLISHED'?'Published edition':'Educator-review draft'));
   text(`${subjects.length} subject${subjects.length===1?'':'s'} · ${topics.length} topic${topics.length===1?'':'s'}`);
   text(indexOnly?'Prepared syllabus, organized into learning areas, units and topics.':'An original DAVI learning edition for educator review.',body);
   if(version.status!=='PUBLISHED')text('DRAFT — Review and approval are required before publication.',body,'#9c3039');
   doc.fontSize(body);const tocGroups:string[][]=[[]];let used=0;
   for(const title of [...subjects.map(s=>(content.categories.length>1?s.category.label+' / ':'')+s.subject.label),'References & review notes']){const height=Math.max(18,doc.heightOfString(title,{width:width()-38,lineGap:2}))+5;if(used+height>doc.page.height-top-bottom-80&&tocGroups[tocGroups.length-1].length){tocGroups.push([]);used=0;}tocGroups[tocGroups.length-1].push(title);used+=height;}
   const tocPages=tocGroups.length,tocStart=doc.bufferedPageRange().count;
   for(let i=0;i<tocPages;i++)doc.addPage();
   const chapters:Array<{title:string;page:number}>=[];
   for(const [index,entry] of subjects.entries()){
    doc.addPage();const chapterOutline=doc.outline.addItem((content.categories.length>1?entry.category.label+' / ':'')+entry.subject.label);doc.addNamedDestination('subject-'+index);chapters.push({title:(content.categories.length>1?entry.category.label+' / ':'')+entry.subject.label,page:pageNumber()});
    const style=subjectStyle(entry.subject,entry.domain,version.styleVersions?.[entry.subject.code]?.id);
    if(version.bookType&&!indexOnly){doc.rect(0,0,doc.page.width,18).fill(style.primary);doc.roundedRect(left,top+80,width(),small?180:240,12).fill(style.secondary);doc.y=top+105;text('DAVI EARLY LEARNING SERIES',10,style.primary);heading(entry.subject.label);text(style.activity,body+2,style.primary);}
    text(`CHAPTER ${index+1}  /  ${entry.category.label}`,9,style.primary);heading(entry.subject.label);
    text(entry.domain.label+' · '+entry.subject.language+(entry.subject.optional?' · Optional subject':''));
    for(const [unitIndex,unit] of entry.subject.units.entries()){
     let unitOutline:any;if(!version.bookType||indexOnly){heading(`Unit ${unitIndex+1}: ${unit.title}`,2);unitOutline=chapterOutline.addItem(`Unit ${unitIndex+1}: ${unit.title}`);}
     if(!unit.topics.length)text('No topics have been saved for this unit.');
     for(const [topicIndex,topic] of unit.topics.entries()){
      if(version.bookType&&!indexOnly){doc.addPage();if(!unitOutline)unitOutline=chapterOutline.addItem(`Unit ${unitIndex+1}: ${unit.title}`);unitOutline.addItem(topic.title);renderTopicPage(doc,{topic,style,plan:version.bookPlans?.[topic.code],images:version.bookImages?.[topic.code]||[],left,right,top,bottom,small,bookType:version.bookType,published:version.status==='PUBLISHED',fallback:version.bookResources?.[topic.code]||[]});continue;}
      if(version.bookImages?.[topic.code]?.length)space(260);heading(`${unitIndex+1}.${topicIndex+1}  ${topic.title}`,2);unitOutline?.addItem(topic.title);if(indexOnly){list('Subtopics',topic.subtopics.map((t,i)=>`${unitIndex+1}.${topicIndex+1}.${i+1} ${t}`));continue;}if(!childEdition)text(topic.description);for(const image of (version.bookImages?.[topic.code]||[])){space(195);doc.image(image,left,doc.y,{fit:[width(),180]});doc.y+=190;}
      if(topic.suggestedMinutes)text(`${topic.suggestedPeriods} teaching periods · ${topic.suggestedMinutes} minutes · Progression level ${topic.progressionLevel}`,body-1,'#62717d');
      list('Subtopics',topic.subtopics);
      for(const c of topic.competencies){heading(c.label,3);list('Learning objectives',c.objectives);list('Expected learning outcomes',c.outcomes);list('Teacher observation criteria',c.observationCriteria);}
      list('Required materials',topic.materials);list('Classroom activities',topic.activities);heading('Independent practice',3);text(topic.independentPractice);list('Assessment methods',topic.assessmentMethods);heading('Observation guidance',3);text(topic.observationGuidelines);list('Safety and adult supervision',topic.safetyInstructions);list('Optional parent-assisted home activities',topic.homeActivities);
      list('Prior learning',topic.prerequisiteCompetencies.map(code=>topics.flatMap(t=>t.topic.competencies).find(c=>c.code===code)?.label||code));
      if(topic.sourceEvidence&&!childEdition){heading('Evidence from the uploaded syllabus',3);text(topic.sourceEvidence,body-1,'#62717d');}
      list('Source references',topic.sourceReferences.map(code=>content.references.find(r=>r.code===code)?.label||code));
      for(const resource of [...topic.resources,...(version.bookResources?.[topic.code]||[])]){heading(resource.title,3);text(resource.body);}
     }
    }
   }
   doc.addPage();chapters.push({title:'References & review notes',page:pageNumber()});heading('References & review notes');text(content.disclaimer);list('Review notes and limitations',content.warnings);
   for(const ref of content.references){heading(ref.label,3);if(ref.notes)text(ref.notes);if(ref.url)text(ref.url,body-1,'#08756c');}
   const range=doc.bufferedPageRange();
   let chapterOffset=0;for(let n=0;n<tocPages;n++){
    doc.switchToPage(tocStart+n);doc.y=top;if(!n)doc.outline.addItem('Contents');heading(n?'Contents (continued)':'Contents');
    for(const chapter of chapters.slice(chapterOffset,chapterOffset+tocGroups[n].length)){const y=doc.y;doc.fontSize(body).fillColor('#273746').text(chapter.title,left,y,{width:width()-38,lineGap:2});const next=doc.y;doc.text(String(chapter.page),doc.page.width-right-28,y,{width:28,align:'right',lineBreak:false});doc.y=Math.max(next,y+18)+5;}chapterOffset+=tocGroups[n].length;
   }
   for(let i=0;i<range.count;i++){
    doc.switchToPage(i);const originalBottom=doc.page.margins.bottom;doc.page.margins.bottom=0;
    doc.fontSize(7).fillColor('#62717d').text(`DAVI · ${version.status==='PUBLISHED'?'Published syllabus':'DRAFT — educator review required'} · ${i+1} / ${range.count}`,left,doc.page.height-28,{width:width(),align:'center',lineBreak:false});doc.page.margins.bottom=originalBottom;
   }
   doc.end();
  }catch(error){doc.destroy();reject(error);}
 });
}
