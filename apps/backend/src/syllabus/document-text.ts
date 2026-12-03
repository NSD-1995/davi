import { BadRequestException } from '@nestjs/common';
const dynamicImport=new Function('specifier','return import(specifier)') as (s:string)=>Promise<any>;
/** Reuses DAVI's installed PDF.js extraction configuration; no OCR or remote URLs. */
export async function documentText(buffer:Buffer,type:string):Promise<string>{
 let text='';
 if(type==='application/pdf'||type==='.pdf'){
  const pdfjs=await dynamicImport('pdfjs-dist/legacy/build/pdf.mjs');
  const doc=await pdfjs.getDocument({data:new Uint8Array(buffer),isEvalSupported:false,useSystemFonts:true,disableFontFace:true,stopAtErrors:true,verbosity:0}).promise;
  try{if(doc.numPages>100)throw new BadRequestException('Syllabus PDFs may contain at most 100 pages. Split longer documents.');
   for(let n=1;n<=doc.numPages;n++){const page=await doc.getPage(n),content=await page.getTextContent();if(content.items.length>20000)throw new BadRequestException('PDF page has too many text elements.');let y:number|undefined;for(const item of content.items){if(typeof item.str!=='string')continue;const current=item.transform?.[5];if(y!==undefined&&current!==undefined&&Math.abs(y-current)>2)text+='\n';text+=item.str+' ';y=current;if(item.hasEOL){text+='\n';y=undefined;}}text+='\n';page.cleanup();if(text.length>80000)throw new BadRequestException('Use at most 80,000 extracted syllabus characters.');}
  }finally{await doc.destroy();}
 }else if(type==='.docx'||type==='application/vnd.openxmlformats-officedocument.wordprocessingml.document')text=String((await require('mammoth').extractRawText({buffer})).value||'');
 else text=buffer.toString('utf8');
 if(!text.trim()||text.length>80000)throw new BadRequestException('Supply a readable source with at most 80,000 characters. Scanned PDFs require text recognition before import.');
 return text;
}
