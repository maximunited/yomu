import { getDatabaseUrl } from '@/lib/database-url';

describe('getDatabaseUrl', () => {
  const env = { DATABASE_URL: 'live', PREVIEW_DATABASE_URL: 'development' };

  it.each([
    ['production', 'live'],
    ['preview', 'development'],
    [undefined, 'live'],
  ])('VERCEL_ENV=%s uses the %s database', (VERCEL_ENV, expected) => {
    expect(getDatabaseUrl({ ...env, VERCEL_ENV })).toBe(expected);
  });

  it('does not fall back to the live database in a preview', () => {
    expect(() =>
      getDatabaseUrl({ DATABASE_URL: 'live', VERCEL_ENV: 'preview' })
    ).toThrow('PREVIEW_DATABASE_URL');
  });
});
