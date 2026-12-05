import { randomBytes } from 'crypto';
const configured=process.env.JWT_SECRET;
if(process.env.NODE_ENV==='production'&&(!configured||configured.length<32))throw new Error('Production requires a JWT_SECRET of at least 32 characters.');
export const jwtSecret=configured||randomBytes(48).toString('base64url');
