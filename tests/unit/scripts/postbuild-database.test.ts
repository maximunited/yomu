const {
  chooseStep,
  failureHelp,
} = require('../../../scripts/postbuild-database');

describe('postbuild database step', () => {
  const DATABASE_URL = 'postgresql://localhost/yomu';

  it.each([
    ['Vercel production', { VERCEL: '1', VERCEL_ENV: 'production' }, 'verify'],
    [
      'Vercel production, even with SKIP_DB_PUSH',
      { VERCEL: '1', VERCEL_ENV: 'production', SKIP_DB_PUSH: '1' },
      'verify',
    ],
    [
      'Vercel production with the bypass',
      { VERCEL: '1', VERCEL_ENV: 'production', SKIP_DB_VERIFY: '1' },
      'skip',
    ],
    [
      'Vercel production with SKIP_DB_VERIFY=false',
      { VERCEL: '1', VERCEL_ENV: 'production', SKIP_DB_VERIFY: 'false' },
      'verify',
    ],
    ['Vercel preview', { VERCEL: '1', VERCEL_ENV: 'preview' }, 'skip'],
    ['elsewhere with a database', {}, 'migrate'],
    ['elsewhere with SKIP_DB_PUSH', { SKIP_DB_PUSH: 'true' }, 'skip'],
  ])('%s', (_name, env, expected) => {
    expect(chooseStep({ DATABASE_URL, ...env }).action).toBe(expected);
  });

  it('skips elsewhere without a database', () => {
    expect(chooseStep({}).action).toBe('skip');
  });

  it('tells drift apart from a check that could not run', () => {
    expect(failureHelp('verify', 4)).toContain('npm run db:migrate');
    expect(failureHelp('verify', 2)).toContain('SKIP_DB_VERIFY');
  });
});
