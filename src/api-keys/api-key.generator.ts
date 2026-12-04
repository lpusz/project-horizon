import { createHash, randomBytes } from 'node:crypto';

export const API_KEY_PREFIX = 'hrz';

// Same format and hash as ApiKeyProvider from @nestjs/authentication, which verifies the
// key; generated here so key management does not depend on the auth module.
export function generateApiKey(): { key: string; id: string; hash: string } {
  const id = randomBytes(8).toString('hex');
  const key = `${API_KEY_PREFIX}_${id}_${randomBytes(32).toString('base64url')}`;
  const hash = createHash('sha256').update(key).digest('base64url');
  return { key, id, hash };
}
