require('reflect-metadata');
const test=require('node:test'),assert=require('node:assert/strict');
const {validateAiConfiguration}=require('../dist/ai/platform-ai-configuration');
const {AiProviderService}=require('../dist/ai/ai-provider.service');
test('AI configuration cannot redirect provider secrets or include URL credentials',()=>{
 const base={provider:'ollama',model:'fixture',endpoint:'http://localhost:11434',timeoutMs:10000};
 assert.equal(validateAiConfiguration(base).model,'fixture');
 assert.throws(()=>validateAiConfiguration({...base,endpoint:'http://169.254.169.254'}));
 assert.throws(()=>validateAiConfiguration({...base,endpoint:'http://user:secret@localhost:11434'}));
 assert.throws(()=>validateAiConfiguration({...base,provider:'openai',endpoint:'https://unapproved.invalid/v1'}));
 assert.throws(()=>validateAiConfiguration({...base,endpoint:'http://localhost:11434?token=secret'}));
 assert.throws(()=>validateAiConfiguration({...base,timeoutMs:0}));
});
test('saved AI configuration is loaded on startup and exposes no API keys',async()=>{
 const service=new AiProviderService(undefined,{platformSetting:{findUnique:async()=>({value:{provider:'ollama',model:'saved-model',endpoint:'http://localhost:11434',timeoutMs:15000}})}});
 await service.onModuleInit();assert.equal(service.configuration.model,'saved-model');assert.equal(service.descriptor().timeoutMs,15000);assert.equal('apiKey' in service.descriptor(),false);
});
