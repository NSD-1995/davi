import { BadRequestException,Body,Controller,Get,Param,Post,Req,Res,UploadedFile,UseGuards,UseInterceptors } from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { extname } from 'path';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { studioDocument } from './studio-document';
import { documentText } from '../syllabus/document-text';
import { CurriculumService } from './curriculum.service';
import { CurriculumJobsService } from './curriculum-jobs.service';
import { LocalMediaStorage } from '../school-experience/media-storage';
import { structureSource } from './source-structure';
import { contentSchema, parse } from './curriculum.dto';
import { createHash,randomUUID } from 'crypto';
@Controller('curriculum/versions') @UseGuards(JwtAuthGuard)
export class CurriculumImportController {
 constructor(private readonly curriculum:CurriculumService,private readonly jobs:CurriculumJobsService,private readonly storage:LocalMediaStorage){}
 @Get(':id/source') source(@Req() req:any,@Param('id') id:string){return this.jobs.source(req.user,id);}
 @Get(':id/source/document')
 async document(@Req() req:any,@Param('id') id:string,@Res() response:any){
  await this.curriculum.platform(req.user);await this.curriculum.version(req.user,id);
  const source=await this.curriculum.db.aiGeneration.findFirst({where:{feature:'CURRICULUM_SOURCE',schoolId:null,generationStatus:'COMPLETED',input:{path:['versionId'],equals:id}},orderBy:{createdAt:'desc'}});
  const output=source?.output as any;if(!output?.storageKey)throw new BadRequestException('Original source document is unavailable for this legacy version.');
  const extension=extname(output.storageKey);response.set({'Content-Type':extension==='.pdf'?'application/pdf':extension==='.docx'?'application/vnd.openxmlformats-officedocument.wordprocessingml.document':'text/plain; charset=utf-8','Content-Disposition':extension==='.pdf'?'inline':'attachment; filename="original-syllabus'+extension+'"','Cache-Control':'private, no-store','X-Content-Type-Options':'nosniff'});response.send(await this.storage.get(output.storageKey));
 }
 @Post(':id/import') @UseInterceptors(FileInterceptor('file',{limits:{fileSize:5*1024*1024,files:1,fields:5}}))
 async import(@Req() req:any,@Param('id') id:string,@UploadedFile() file:any,@Body() body:any){
  await this.curriculum.platform(req.user);
  const version=await this.curriculum.version(req.user,id);if(version.status!=='DRAFT')throw new BadRequestException('Create a new draft version before uploading a syllabus.');
  if(!file?.buffer)throw new BadRequestException('Choose a PDF, DOCX, TXT or structured JSON syllabus file.');
  const extension=extname(file.originalname||'').toLowerCase(),buffer:Buffer=file.buffer;if(buffer.length>5*1024*1024)throw new BadRequestException('Source documents may be at most 5 MB.');
  if(!['.pdf','.docx','.txt','.json'].includes(extension))throw new BadRequestException('Import supports PDF, DOCX, TXT and structured JSON files up to 5 MB.');
  if(extension==='.pdf'&&buffer.toString('ascii',0,5)!=='%PDF-')throw new BadRequestException('This file is not a valid PDF.');
  if(extension==='.docx'&&(buffer[0]!==0x50||buffer[1]!==0x4b))throw new BadRequestException('This file is not a valid DOCX document.');
  if(['.txt','.json'].includes(extension)&&(buffer.includes(0)||buffer.toString('utf8').includes('\uFFFD')))throw new BadRequestException('Save this text file with UTF-8 encoding before importing.');
  if(extension==='.docx'){
   try{const zip=await require('jszip').loadAsync(buffer);const files=Object.values(zip.files) as any[];if(files.length>1000||files.reduce((sum,f)=>sum+(f._data?.uncompressedSize||0),0)>20*1024*1024)throw new Error('Expanded document too large.');if(!zip.file('word/document.xml'))throw new Error('Missing Word document.');}catch{throw new BadRequestException('Choose a valid DOCX document with less than 20 MB of expanded content.');}
  }
  let sourceText:string,pages:any[]=[];try{const extracted=await studioDocument(buffer,extension,(version.content as any)?.languages||[]);sourceText=extracted.text;pages=extracted.pages;}catch(error){if(error instanceof BadRequestException)throw error;throw new BadRequestException('This document could not be read. Try a text-based PDF, DOCX or UTF-8 TXT file.');}
  if(sourceText.trim().length<30)throw new BadRequestException('The uploaded syllabus needs at least 30 readable characters to extract topics.');
  const sourceId=randomUUID(),reference='UPLOAD_'+sourceId.replace(/-/g,'');
  let content:any;
  if(body.structure==='true'){
   if(Number(body.revision)!==version.revision)throw new BadRequestException('Version changed; reload before uploading.');
   if(extension==='.json'){try{content=parse(contentSchema,JSON.parse(sourceText));}catch(error){throw new BadRequestException('Upload valid DAVI curriculum JSON: '+(error as Error).message);}}
   else content=structureSource(sourceText,parse(contentSchema,version.content),reference);
  }
  if((version.content as any)?.studio){const base=parse(contentSchema,content||version.content);base.studio={...parse(contentSchema,version.content).studio!,...base.studio,sourceId,indexGenerationId:undefined,warnings:[],resolvedWarnings:[],excludedSourceLines:[]};if(body.structure!=='true')base.categories.forEach(c=>{c.domains=[];});content=base;}
  // JSON bytes use the existing private text storage format; the original bytes are unchanged.
  const storageKey=randomUUID()+(extension==='.json'?'.txt':extension);await this.storage.put(storageKey,buffer);
  try{
   const data:any={id:sourceId,schoolId:null,userId:req.user.id,feature:'CURRICULUM_SOURCE',model:'document-extraction',provider:'local',promptVersion:'source-upload-v2',generationStatus:'COMPLETED',input:{versionId:id},output:{sourceText,pages,sourceName:String(file.originalname).slice(0,200),storageKey,fingerprint:createHash('sha256').update(buffer).digest('hex')},finishedAt:new Date()};
   const persist=async(tx:any)=>{
    // Serialize uploads with optimistic draft editing and publication.
    {const changed=await tx.curriculumVersion.updateMany({where:{id,status:'DRAFT',revision:version.revision},data:{...(content?{content}:{}),revision:{increment:1}}});if(!changed.count)throw new BadRequestException('Version changed; reload before uploading.');}
    const source=await tx.aiGeneration.create({data});
    await this.curriculum.audit(tx,req.user,'CURRICULUM_SOURCE_UPLOADED',id,{sourceId,fingerprint:data.output.fingerprint});
    return {id:source.id,sourceName:data.output.sourceName,sourceText,characters:sourceText.length,createdAt:source.createdAt};
   };
   return await this.curriculum.db.$transaction(persist);
  }catch(error){await this.storage.remove(storageKey);throw error;}
 }
}
