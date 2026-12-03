import { z } from 'zod';
// Zod 3 is already installed. Runtime refinements remain authoritative after generation.
export function jsonSchema(schema: z.ZodTypeAny): Record<string, any> {
  const d = schema._def as any;
  switch (d.typeName) {
    case 'ZodEffects': return jsonSchema(d.schema);
    case 'ZodOptional': case 'ZodDefault': return jsonSchema(d.innerType);
    case 'ZodNullable': return { anyOf: [jsonSchema(d.innerType), { type: 'null' }] };
    case 'ZodObject': {
      const shape = d.shape();
      return { type: 'object', properties: Object.fromEntries(Object.entries(shape).map(([k, v]) => [k, jsonSchema(v as z.ZodTypeAny)])), required: Object.keys(shape).filter(k => !shape[k].isOptional()), additionalProperties: false };
    }
    case 'ZodArray': return { type: 'array', items: jsonSchema(d.type), ...(d.minLength ? { minItems: d.minLength.value } : {}), ...(d.maxLength ? { maxItems: d.maxLength.value } : {}) };
    case 'ZodEnum': return { type: 'string', enum: d.values };
    case 'ZodLiteral': return { const: d.value, type: typeof d.value };
    case 'ZodUnion': return { anyOf: d.options.map(jsonSchema) };
    case 'ZodBoolean': return { type: 'boolean' };
    case 'ZodNumber': {
      const result: any = { type: d.checks.some((c: any) => c.kind === 'int') ? 'integer' : 'number' };
      for (const c of d.checks) { if (c.kind === 'min') result.minimum = c.value; if (c.kind === 'max') result.maximum = c.value; }
      return result;
    }
    case 'ZodString': {
      const result: any = { type: 'string' };
      for (const c of d.checks) { if (c.kind === 'min') result.minLength = c.value; if (c.kind === 'max') result.maxLength = c.value; if (c.kind === 'regex') result.pattern = c.regex.source; if (c.kind === 'uuid') result.format = 'uuid'; }
      return result;
    }
    default: throw new Error(`Unsupported AI output schema type: ${d.typeName}`);
  }
}
