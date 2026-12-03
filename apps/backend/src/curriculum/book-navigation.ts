/** Read navigation from the rendered PDF, never infer page numbers from topic counts. */
import { BadRequestException } from '@nestjs/common';
import { createHash } from 'crypto';
const pageCache=new Map<string,Buffer>();
/** Rasterize the exact print PDF; this is a reader adapter, not a second layout engine. */
export async function bookPage(pdf:Buffer,number:number){
 if(!Number.isInteger(number)||number<1||number>2000)throw new BadRequestException('Choose a valid book page.');
 const key=createHash('sha256').update(pdf).digest('hex')+':'+number,cached=pageCache.get(key);if(cached)return cached;
 const canvas=require('@napi-rs/canvas');for(const name of ['DOMMatrix','Path2D','ImageData'])if(!(globalThis as any)[name])(globalThis as any)[name]=canvas[name];
 class CanvasFactory{create(width:number,height:number){const image=canvas.createCanvas(Math.ceil(width),Math.ceil(height));return {canvas:image,context:image.getContext('2d')};}reset(target:any,width:number,height:number){target.canvas.width=Math.ceil(width);target.canvas.height=Math.ceil(height);}destroy(target:any){target.canvas.width=target.canvas.height=0;target.canvas=null;target.context=null;}}
 const pdfjs=await (new Function('return import("pdfjs-dist/legacy/build/pdf.mjs")'))(),doc=await pdfjs.getDocument({data:new Uint8Array(pdf),CanvasFactory,isEvalSupported:false,useSystemFonts:true,verbosity:0}).promise;
 try{if(number>doc.numPages)throw new BadRequestException('Page exceeds the book length.');const page=await doc.getPage(number),viewport=page.getViewport({scale:1.6}),image=canvas.createCanvas(Math.ceil(viewport.width),Math.ceil(viewport.height));await page.render({canvasContext:image.getContext('2d'),viewport}).promise;const png=image.toBuffer('image/png') as Buffer;if(pageCache.size>=16)pageCache.delete(pageCache.keys().next().value!);pageCache.set(key,png);return png;}finally{await doc.destroy();}
}
export async function bookNavigation(pdf:Buffer){
 const pdfjs=await (new Function('return import("pdfjs-dist/legacy/build/pdf.mjs")'))(),doc=await pdfjs.getDocument({data:new Uint8Array(pdf),useSystemFonts:true,verbosity:0}).promise;
 try{const outline=await doc.getOutline()||[],chapters:Array<{title:string;page:number;level:number}>=[];const read=async(items:any[],level=0)=>{for(const item of items){let dest=item.dest;if(typeof dest==='string')dest=await doc.getDestination(dest);if(Array.isArray(dest)&&dest[0])chapters.push({title:item.title,page:(await doc.getPageIndex(dest[0]))+1,level});if(item.items?.length)await read(item.items,level+1);}};await read(outline);return {pages:doc.numPages,contentsPage:chapters.find(c=>c.title==='Contents')?.page||2,chapters:chapters.filter(c=>c.title!=='Contents')};}finally{await doc.destroy();}
}
