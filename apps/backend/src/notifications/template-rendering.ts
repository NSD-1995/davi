import { BadRequestException } from '@nestjs/common';
export const templateVariables=['schoolName','adminName','expiryDate','loginUrl'];
export function renderNotificationText(text:string,values:Record<string,string>){
 const rendered=text.replace(/{{(\w+)}}/g,(_,name)=>{
  if(!templateVariables.includes(name)||typeof values[name]!=='string')throw new BadRequestException('Missing or unsupported template variable.');
  return values[name];
 });
 if(/{{|}}/.test(rendered))throw new BadRequestException('Invalid template variable syntax.');
 return rendered;
}
