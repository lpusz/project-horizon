import { createHash } from 'node:crypto';
import { API_KEY_PREFIX, generateApiKey } from './api-key.generator.js';

describe('generateApiKey', () => {
  it('generates hrz_<16 hex>_<43 base64url> keys', () => {
    const { key, id } = generateApiKey();
    expect(API_KEY_PREFIX).toBe('hrz');
    expect(key).toMatch(/^hrz_[0-9a-f]{16}_[A-Za-z0-9_-]{43}$/);
    expect(key.split('_')[1]).toBe(id);
  });

  it('hash is the base64url SHA-256 of the whole key', () => {
    const { key, hash } = generateApiKey();
    expect(hash).toBe(createHash('sha256').update(key).digest('base64url'));
    expect(hash).not.toContain(key);
  });

  it('two keys differ', () => {
    const first = generateApiKey();
    const second = generateApiKey();
    expect(first.key).not.toBe(second.key);
    expect(first.id).not.toBe(second.id);
  });
});
