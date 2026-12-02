import { generatePassword, parseCreateUserArgs } from './create-user.args.js';

describe('parseCreateUserArgs', () => {
  it('parses and lowercases username and email', () => {
    expect(
      parseCreateUserArgs([
        '--username',
        ' TestUser ',
        '--email',
        'Test@Example.com',
      ]),
    ).toEqual({ username: 'testuser', email: 'test@example.com' });
  });

  it('rejects a missing --email', () => {
    expect(() => parseCreateUserArgs(['--username', 'testuser'])).toThrow(
      /email/,
    );
  });

  it('rejects an invalid email', () => {
    expect(() =>
      parseCreateUserArgs(['--username', 'testuser', '--email', 'nope']),
    ).toThrow(/email/);
  });

  it('rejects a username with spaces', () => {
    expect(() =>
      parseCreateUserArgs([
        '--username',
        'test user',
        '--email',
        'test@example.com',
      ]),
    ).toThrow(/username/);
  });

  it('rejects an unknown option', () => {
    expect(() =>
      parseCreateUserArgs([
        '--username',
        'testuser',
        '--email',
        'test@example.com',
        '--password',
        'x',
      ]),
    ).toThrow();
  });
});

describe('generatePassword', () => {
  it('returns 24 url-safe characters and differs between calls', () => {
    const first = generatePassword();
    expect(first).toMatch(/^[A-Za-z0-9_-]{24}$/);
    expect(generatePassword()).not.toBe(first);
  });
});
