import { randomBytes } from 'crypto';

/** Uses a predictable password only for local/test account creation. */
export function accountCreationPassword() {
  return `DAVI-${randomBytes(6).toString('base64url')}`;
}
