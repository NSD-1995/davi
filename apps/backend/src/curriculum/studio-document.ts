import { BadRequestException } from '@nestjs/common';
import { existsSync } from 'fs';
import { resolve } from 'path';
import { documentText } from '../syllabus/document-text';
export async function studioDocument(buffer:Buffer,extension:string,languages:string[]=[]){
 if(extension!=='.pdf')return {text:extension==='.json'?buffer.toString('utf8'):await documentText(buffer,extension),pages:[] as Array<{page:number;text:string;ocr:boolean}>};
 const canvas=require('@napi-rs/canvas');for(const key of ['DOMMatrix','Path2D','ImageData'])if(!(globalThis as any)[key])(globalThis as any)[key]=canvas[key];
 const pdfjs=await (new Function('return import("pdfjs-dist/legacy/build/pdf.mjs")'))(),doc=await pdfjs.getDocument({data:new Uint8Array(buffer),isEvalSupported:false,useSystemFonts:true,verbosity:0}).promise;
 const pages:Array<{page:number;text:string;ocr:boolean}>=[];let worker:any,ocrPages=0;
 try{
  if(doc.numPages>100)throw new BadRequestException('Syllabus PDFs may contain at most 100 pages.');
  for(let n=1;n<=doc.numPages;n++){
   const page=await doc.getPage(n),content=await page.getTextContent();let text='',lastY:number|undefined;
   if(content.items.length>20000)throw new BadRequestException('PDF page contains too many elements.');
   for(const item of content.items){if(typeof item.str!=='string')continue;const y=item.transform?.[5];if(lastY!==undefined&&y!==undefined&&Math.abs(y-lastY)>2)text+='\n';text+=item.str+' ';lastY=y;if(item.hasEOL){text+='\n';lastY=undefined;}}
   let ocr=false;if(text.trim().length<10){
    if(++ocrPages>10)throw new BadRequestException('Split scanned PDFs into at most ten scanned pages per upload.');
    const language=process.env.CURRICULUM_OCR_LANGUAGE||'eng';if(!/^[a-z]{3}(\+[a-z]{3})*$/.test(language))throw new BadRequestException('Invalid local OCR language configuration.');if(languages.some(l=>/tamil|தமிழ்/i.test(l))&&!language.split('+').includes('tam'))throw new BadRequestException('Scanned Tamil content requires local tam.traineddata and CURRICULUM_OCR_LANGUAGE=eng+tam.');
    const langPath=resolve(process.env.CURRICULUM_OCR_MODEL_DIR||resolve(process.env.PRIVATE_UPLOAD_DIR||'../../private-uploads','ocr-models'));
    if(language.split('+').some(l=>!existsSync(resolve(langPath,l+'.traineddata'))))throw new BadRequestException('Scanned PDF detected. Configure local OCR traineddata in CURRICULUM_OCR_MODEL_DIR for '+language+'. No model will be downloaded automatically.');
    if(!worker)worker=await require('tesseract.js').createWorker(language,1,{langPath,gzip:false,cacheMethod:'none'});
    const viewport=page.getViewport({scale:1.5});if(viewport.width*viewport.height>12000000)throw new BadRequestException('Scanned page dimensions exceed OCR limits.');const image=canvas.createCanvas(Math.ceil(viewport.width),Math.ceil(viewport.height));await page.render({canvasContext:image.getContext('2d'),viewport}).promise;
    let timer:ReturnType<typeof setTimeout>|undefined;try{const result:any=await Promise.race([worker.recognize(image.toBuffer('image/png')),new Promise((_,reject)=>{timer=setTimeout(()=>reject(new BadRequestException('Local OCR timed out. Split the scanned document.')),60000);})]);if(result.data.confidence<60)throw new BadRequestException('OCR confidence is too low. Configure the matching local OCR language or upload a text-based document.');text=result.data.text;ocr=true;}finally{if(timer)clearTimeout(timer);}
   }
   pages.push({page:n,text:text.trim(),ocr});page.cleanup();if(pages.reduce((sum,p)=>sum+p.text.length,0)>80000)throw new BadRequestException('Use at most 80,000 extracted characters.');
  }
 }finally{await doc.destroy();if(worker)await worker.terminate();}
 const text=pages.map(p=>p.text).join('\n');if(text.trim().length<30)throw new BadRequestException('No readable syllabus content was found after extraction and OCR.');return {text,pages};
}
