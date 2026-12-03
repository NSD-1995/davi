export function schoolSlugError(value:string):string {
 if(!value.trim())return 'Enter a school URL name, for example green-valley.';
 if(value.length<2)return 'School URL name is too short. Enter at least 2 characters.';
 if(value.length>60)return `School URL name is too long (${value.length} characters). Remove ${value.length-60} characters to stay within the 60-character limit.`;
 if(/\s/.test(value))return 'School URL name cannot contain spaces. Replace spaces with hyphens, for example green-valley.';
 if(/[^a-z0-9-]/.test(value))return 'School URL name contains unsupported characters. Use letters a–z, numbers 0–9 and hyphens (-); remove punctuation such as underscores, dots or slashes.';
 if(value.startsWith('-')||value.endsWith('-'))return 'School URL name cannot start or end with a hyphen. Remove the first or last hyphen.';
 if(value.includes('--'))return 'School URL name cannot contain consecutive hyphens. Replace each repeated hyphen with a single hyphen.';
 return '';
}
