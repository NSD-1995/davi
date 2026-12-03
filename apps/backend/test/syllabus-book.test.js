const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const {syllabusBook}=require('../dist/curriculum/syllabus-book'),{sampleCurriculum}=require('../dist/curriculum/curriculum-seeds');
for(const size of ['A4','A5'])test(`syllabus book ${size} includes cover, contents, all subjects, source evidence and numbered pages`,async()=>{
 const content=sampleCurriculum();content.title='DAVI LKG Syllabus — Print Layout Test';const topic=content.categories[0].domains[0].subjects[0].units[0].topics[0];topic.sourceEvidence='Teacher-provided source evidence for this layout test.';
 const pdf=await syllabusBook({content,label:'1.0',status:'DRAFT'},size),pdfjs=await import('pdfjs-dist/legacy/build/pdf.mjs'),doc=await pdfjs.getDocument({data:new Uint8Array(pdf),verbosity:0,useSystemFonts:true}).promise;
 try{assert.ok(doc.numPages>=12);const pages=[];for(let n=1;n<=doc.numPages;n++){const p=await doc.getPage(n);pages.push((await p.getTextContent()).items.map(x=>x.str).join(' '));const view=p.getViewport({scale:1});assert.ok(Math.abs(view.width-(size==='A4'?595.28:419.53))<1);assert.ok(Math.abs(view.height-(size==='A4'?841.89:595.28))<1);}
  const all=pages.join(' ');for(const expected of ['Contents','Care and independence','Early numeracy','References & review notes','Teacher-provided source evidence','Safety and adult supervision','DRAFT'])assert.ok(all.includes(expected),expected);assert.ok(pages.at(-1).includes(`${doc.numPages} / ${doc.numPages}`));
  const dir=path.resolve('../../output/pdf');fs.mkdirSync(dir,{recursive:true});fs.writeFileSync(path.join(dir,`syllabus-book-layout-${size}.pdf`),pdf);
 }finally{await doc.destroy();}
});
