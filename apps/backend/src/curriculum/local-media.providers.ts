import { Injectable,ServiceUnavailableException } from '@nestjs/common';
import { spawn } from 'child_process';
import { readFile,writeFile,mkdir,unlink } from 'fs/promises';
import { basename,dirname,resolve } from 'path';
import { randomUUID } from 'crypto';
import { setting } from '../ai/ai-provider.service';
import { LocalMediaStorage } from '../school-experience/media-storage';

export interface ImageProvider {generate(input:{prompt:string;negativePrompt:string;width:number;height:number;seed:number}):Promise<Buffer>;health():Promise<boolean>;}
export interface AudioProvider {generate(text:string,output:string):Promise<void>;health():Promise<boolean>;}
export interface VideoRenderer {render(images:string[],audio:string,output:string,seconds:number,scenes?:Array<{seconds:number;narration:string;overlay:string}>):Promise<void>;health():Promise<boolean>;}
export interface VideoProvider {readonly enabled:boolean;}
export interface MediaStorageProvider {put(extension:string,data:Buffer):Promise<string>;get(key:string):Promise<Buffer>;path(key:string):string;}
export const IMAGE_PROVIDER=Symbol('ACADEMIC_IMAGE_PROVIDER'),AUDIO_PROVIDER=Symbol('ACADEMIC_AUDIO_PROVIDER'),VIDEO_RENDERER=Symbol('ACADEMIC_VIDEO_RENDERER'),ACADEMIC_MEDIA_STORAGE=Symbol('ACADEMIC_MEDIA_STORAGE');
export type { AiProvider as TextProvider } from '../ai/providers/provider';
export function localProvider<T>(name:string,expected:string,provider:T){if((process.env[name]||expected)!==expected)throw new Error(`Unsupported ${name}. Configure a tested provider adapter.`);return provider;}
export function runLocal(binary:string,args:string[],input?:string,timeout=120000,cwd?:string):Promise<void>{return new Promise((ok,fail)=>{
 const child=spawn(binary,args,{shell:false,windowsHide:true,cwd,stdio:['pipe','ignore','pipe']});let settled=false;const finish=(error?:Error)=>{if(settled)return;settled=true;clearTimeout(timer);error?fail(error):ok();};
 const timer=setTimeout(()=>{child.kill();finish(new ServiceUnavailableException('Local media process timed out.'));},timeout);
 // Diagnostics may contain document text or local paths; do not return them to clients.
 child.stderr?.on('data',()=>{});child.on('error',()=>finish(new ServiceUnavailableException('Local media executable is unavailable. Configure its absolute path.')));child.on('close',code=>finish(code===0?undefined:new ServiceUnavailableException('Local media process failed. Check the installed model, memory and service configuration.')));child.stdin?.on('error',()=>{});child.stdin?.end(input);
 });}
async function json(url:string,body?:unknown,timeout=5000){const r=await fetch(url,{method:body===undefined?'GET':'POST',headers:body===undefined?{}:{'Content-Type':'application/json'},body:body===undefined?undefined:JSON.stringify(body),signal:AbortSignal.timeout(timeout)});if(!r.ok)throw new ServiceUnavailableException('Local media service rejected the request.');return r.json();}
export class ComfyImageProvider implements ImageProvider {
 private base=(process.env.COMFYUI_BASE_URL||'http://localhost:8188').replace(/\/$/,'');
 async health(){try{if(!process.env.COMFYUI_IMAGE_WORKFLOW)return false;const workflow=JSON.parse(await readFile(process.env.COMFYUI_IMAGE_WORKFLOW,'utf8'));if(!workflow||!Object.values(workflow).some((node:any)=>typeof node?.class_type==='string'))return false;await json(this.base+'/system_stats');return true;}catch{return false;}}
 async generate(input:{prompt:string;negativePrompt:string;width:number;height:number;seed:number}){
  if(!process.env.COMFYUI_IMAGE_WORKFLOW)throw new ServiceUnavailableException('Configure COMFYUI_IMAGE_WORKFLOW with a reviewed local API workflow file.');
  const template=JSON.parse(await readFile(process.env.COMFYUI_IMAGE_WORKFLOW,'utf8'));
  const values:any={PROMPT:input.prompt,NEGATIVE_PROMPT:input.negativePrompt,WIDTH:input.width,HEIGHT:input.height,SEED:input.seed,MODEL:process.env.IMAGE_MODEL||''};
  const substitute=(v:any):any=>typeof v==='string'&&/^\{\{[A-Z_]+\}\}$/.test(v)?values[v.slice(2,-2)]:Array.isArray(v)?v.map(substitute):v&&typeof v==='object'?Object.fromEntries(Object.entries(v).map(([k,x])=>[k,substitute(x)])):v;
  const prompt=substitute(template),queued=await json(this.base+'/prompt',{prompt,client_id:randomUUID()}),id=queued.prompt_id;
  if(typeof id!=='string')throw new ServiceUnavailableException('ComfyUI did not return a generation identifier.');
  const until=Date.now()+setting('MEDIA_REQUEST_TIMEOUT_MS',180000,1000,600000);
  try{while(Date.now()<until){
   const h=await json(this.base+'/history/'+encodeURIComponent(id)),entry=h[id];
   if(entry?.status?.status_str==='error')throw new ServiceUnavailableException('ComfyUI generation failed. Check GPU memory and the workflow.');
   const outputs:any[]=Object.values(entry?.outputs||{}),image=outputs.flatMap(o=>o.images||[])[0];
   if(image){const q=new URLSearchParams({filename:image.filename,subfolder:image.subfolder||'',type:image.type||'output'});const response=await fetch(this.base+'/view?'+q,{signal:AbortSignal.timeout(15000)});if(!response.ok)throw new ServiceUnavailableException('Image download failed.');return boundedResponse(response,20_000_000);}
   await new Promise(r=>setTimeout(r,500));
  }throw new ServiceUnavailableException('ComfyUI generation timed out.');}catch(e){await json(this.base+'/queue',{delete:[id]}).catch(()=>{});throw e;}
 }
}
export async function boundedResponse(response:Response,max:number){const reader=response.body?.getReader();if(!reader)throw new ServiceUnavailableException('Media response is empty.');let size=0;const chunks:Buffer[]=[];try{for(;;){const {done,value}=await reader.read();if(done)break;size+=value.length;if(size>max)throw new ServiceUnavailableException('Generated media exceeds the size limit.');chunks.push(Buffer.from(value));}return Buffer.concat(chunks);}finally{await reader.cancel().catch(()=>{});}}
export async function validateGeneratedPng(data:Buffer){
 if(data.length<24||!data.subarray(0,8).equals(Buffer.from([137,80,78,71,13,10,26,10]))||data.toString('ascii',12,16)!=='IHDR')throw new ServiceUnavailableException('ComfyUI workflow must return a valid PNG image.');
 const width=data.readUInt32BE(16),height=data.readUInt32BE(20);if(!width||!height||width>2048||height>2048)throw new ServiceUnavailableException('Generated image dimensions exceed the configured safety limit.');
 try{const {loadImage,createCanvas}=await import('@napi-rs/canvas'),image=await loadImage(data),canvas=createCanvas(width,height);canvas.getContext('2d').drawImage(image,0,0);return canvas.toBuffer('image/png');}catch{throw new ServiceUnavailableException('Generated PNG image could not be decoded.');}
}
export class PiperAudioProvider implements AudioProvider {
 async health(){if(!process.env.PIPER_MODEL||process.env.PIPER_VOICE_LICENSE_REVIEWED!=='true')return false;try{await readFile(process.env.PIPER_MODEL);await runLocal(process.env.PIPER_BIN||'piper',['--help'],undefined,5000);return true;}catch{return false;}}
 async generate(text:string,output:string){if(!process.env.PIPER_MODEL||process.env.PIPER_VOICE_LICENSE_REVIEWED!=='true')throw new ServiceUnavailableException('Configure a local Piper voice and review its language and license before enabling narration.');await runLocal(process.env.PIPER_BIN||'piper',['--model',process.env.PIPER_MODEL,'--output_file',output],text,setting('MEDIA_REQUEST_TIMEOUT_MS',180000,1000,600000));}
}
/** Explicit opt-in to installed Windows voices; no cloud service or voice download. */
export class WindowsSpeechAudioProvider implements AudioProvider {
 private script(render:boolean){return Buffer.from(`$ErrorActionPreference='Stop';[Console]::InputEncoding=[System.Text.UTF8Encoding]::new($false);Add-Type -AssemblyName System.Speech;$payload=[Console]::In.ReadToEnd()|ConvertFrom-Json;$speech=New-Object System.Speech.Synthesis.SpeechSynthesizer;try{$voice=$speech.GetInstalledVoices()|Where-Object {$_.VoiceInfo.Name -eq $payload.voice -and $_.Enabled};if(!$voice){throw 'Configured local voice is unavailable'};if(!$voice.VoiceInfo.Culture.Name.StartsWith($payload.language,[System.StringComparison]::OrdinalIgnoreCase)){throw 'Configured voice language does not match'};$speech.SelectVoice($payload.voice);${render?'$speech.SetOutputToWaveFile($payload.output);$speech.Speak($payload.text);':''}}finally{$speech.Dispose()}`,'utf16le').toString('base64');}
 async health(){if(process.platform!=='win32'||!process.env.SAPI_VOICE_NAME)return false;try{await runLocal(process.env.SAPI_POWERSHELL_BIN||'powershell.exe',['-NoProfile','-NonInteractive','-EncodedCommand',this.script(false)],JSON.stringify({voice:process.env.SAPI_VOICE_NAME,language:process.env.SAPI_LANGUAGE||'en-US'}),10000);return true;}catch{return false;}}
 async generate(text:string,output:string){if(process.platform!=='win32'||!process.env.SAPI_VOICE_NAME)throw new ServiceUnavailableException('Configure SAPI_VOICE_NAME with an installed local Windows voice.');await runLocal(process.env.SAPI_POWERSHELL_BIN||'powershell.exe',['-NoProfile','-NonInteractive','-EncodedCommand',this.script(true)],JSON.stringify({voice:process.env.SAPI_VOICE_NAME,language:process.env.SAPI_LANGUAGE||'en-US',text,output}),setting('MEDIA_REQUEST_TIMEOUT_MS',180000,1000,600000));}
}
export class FfmpegVideoRenderer implements VideoRenderer {
 async health(){try{await runLocal(process.env.FFMPEG_BIN||'ffmpeg',['-version'],undefined,5000);return true;}catch{return false;}}
 async render(images:string[],audio:string,output:string,seconds:number,scenes?:Array<{seconds:number;narration:string;overlay:string}>){
  if(!images.length||images.length>12||seconds<30||seconds>60)throw new ServiceUnavailableException('Composed videos require 1–12 images and 30–60 seconds.');
  if(scenes&&(scenes.length!==images.length||scenes.reduce((n,s)=>n+s.seconds,0)!==seconds))throw new ServiceUnavailableException('Storyboard scene count and duration must match the selected images and video duration.');
  const width=setting('VIDEO_WIDTH',1280,320,1920),height=setting('VIDEO_HEIGHT',720,240,1080),args=['-y'];
  images.forEach((file,i)=>args.push('-loop','1','-t',String(scenes?.[i].seconds||seconds/images.length),'-i',file));args.push('-i',audio);
  const subtitleFile=output+'.srt',timestamp=(value:number)=>{const ms=Math.round(value*1000);return `${String(Math.floor(ms/3600000)).padStart(2,'0')}:${String(Math.floor(ms/60000)%60).padStart(2,'0')}:${String(Math.floor(ms/1000)%60).padStart(2,'0')},${String(ms%1000).padStart(3,'0')}`;};let elapsed=0;
  if(scenes)await writeFile(subtitleFile,scenes.map((s,i)=>{const start=elapsed;elapsed+=s.seconds;return `${i+1}\n${timestamp(start)} --> ${timestamp(elapsed)}\n${(s.overlay+'\n'+s.narration).replace(/[<>]/g,'').replace(/\r/g,'')}\n`;}).join('\n'),'utf8');
  const filters=images.map((_,i)=>{const duration=scenes?.[i].seconds||seconds/images.length;return `[${i}:v]scale=${width}:${height}:force_original_aspect_ratio=decrease,pad=${width}:${height}:(ow-iw)/2:(oh-ih)/2,zoompan=z='min(zoom+0.0004,1.08)':d=1:s=${width}x${height}:fps=25,trim=duration=${duration},fade=t=in:st=0:d=0.3,fade=t=out:st=${duration-0.3}:d=0.3,setpts=PTS-STARTPTS[v${i}]`;}).join(';')+';'+images.map((_,i)=>`[v${i}]`).join('')+`concat=n=${images.length}:v=1:a=0${scenes?`,subtitles='${basename(subtitleFile)}'`:''}[outv]`;
  args.push('-filter_complex',filters,'-map','[outv]','-map',`${images.length}:a`,'-af','apad','-t',String(seconds),'-c:v','libx264','-pix_fmt','yuv420p','-c:a','aac','-movflags','+faststart',output);
  try{await runLocal(process.env.FFMPEG_BIN||'ffmpeg',args,undefined,setting('MEDIA_REQUEST_TIMEOUT_MS',180000,1000,600000),dirname(output));}finally{if(scenes)await unlink(subtitleFile).catch(()=>{});}
 }
}
export class ExperimentalVideoProvider implements VideoProvider {get enabled(){return process.env.GENERATIVE_VIDEO_ENABLED==='true';}}
@Injectable()
export class PrivateAcademicStorage implements MediaStorageProvider {
 constructor(private readonly local:LocalMediaStorage){}
 path(key:string){return this.local.path(key);}
 async put(extension:string,data:Buffer){const key=randomUUID()+'.'+extension;await this.local.put(key,data);return key;}
 async get(key:string){return this.local.get(key);}
 async remove(key:string){return this.local.remove(key);}
}
