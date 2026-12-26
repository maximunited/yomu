/**
 * Vercel previews must never touch the live database. The Neon integration
 * shares one DATABASE_URL between previews and production, so previews read
 * PREVIEW_DATABASE_URL and fail without it instead of falling back.
 */
type Env = Record<string, string | undefined>;

function databaseUrlName(env: Env): string {
  return env.VERCEL_ENV === 'preview' ? 'PREVIEW_DATABASE_URL' : 'DATABASE_URL';
}

export function hasDatabaseUrl(env: Env = process.env): boolean {
  return Boolean(env[databaseUrlName(env)]);
}

export function getDatabaseUrl(env: Env = process.env): string {
  const name = databaseUrlName(env);
  const url = env[name];

  if (!url) {
    throw new Error(`${name} environment variable is not set`);
  }

  return url;
}
