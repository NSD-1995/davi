import { BadRequestException } from '@nestjs/common';
import { z } from 'zod';
const schema=z.object({provider:z.enum(['ollama','openai']),model:z.string().trim().min(1).max(120),endpoint:z.string().url().max(500),timeoutMs:z.number().int().min(1000).max(300000)}).strict();
export function validateAiConfiguration(raw:unknown){
 const parsed=schema.safeParse(raw);if(!parsed.success)throw new BadRequestException('Choose a supported provider, model, endpoint and timeout.');
 const d=parsed.data,url=new URL(d.endpoint);
 if(url.username||url.password||url.search||url.hash)throw new BadRequestException('Provider URLs must not contain credentials, query parameters or fragments.');
 if(d.provider==='openai'){
  const configured=process.env.AI_PROVIDER==='openai'?process.env.AI_BASE_URL:undefined;
  if(d.endpoint.replace(/\/$/,'')!=='https://api.openai.com/v1'&&d.endpoint.replace(/\/$/,'')!==configured?.replace(/\/$/,''))throw new BadRequestException('OpenAI endpoints must match the official endpoint or a deployment-approved endpoint.');
 }else{
  const approved=new Set(['localhost','127.0.0.1','[::1]',...(process.env.AI_ALLOWED_HOSTS||'').split(',').map(s=>s.trim()).filter(Boolean)]);
  if(!['http:','https:'].includes(url.protocol)||!approved.has(url.hostname))throw new BadRequestException('Use a local Ollama endpoint or a host approved by the deployment.');
 }
 return {...d,endpoint:d.endpoint.replace(/\/$/,'')};
}
