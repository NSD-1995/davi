import { z } from 'zod';
/** Provider format uses Zod's public JSON Schema API; runtime parsing remains authoritative. */
export function jsonSchema(schema:z.ZodTypeAny):Record<string,any>{
 const result=z.toJSONSchema(schema,{target:'draft-7',unrepresentable:'any',io:'input'}) as Record<string,any>;
 delete result.$schema;
 function strict(node:any){if(!node||typeof node!=='object')return;if(node.type==='object')node.additionalProperties=false;for(const value of Object.values(node))if(Array.isArray(value))value.forEach(strict);else if(value&&typeof value==='object')strict(value);}
 strict(result);return result;
}
