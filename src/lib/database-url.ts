/**
 * Vercel previews must never touch the live database. The Neon integration
 * shares one DATABASE_URL between previews and production, so previews read
 * PREVIEW_DATABASE_URL and fail without it instead of falling back.
 */
export function getDatabaseUrl(
  env: Record<string, string | undefined> = process.env
): string {
  const name =
    env.VERCEL_ENV === 'preview' ? 'PREVIEW_DATABASE_URL' : 'DATABASE_URL';
  const url = env[name];

  if (!url) {
    throw new Error(`${name} environment variable is not set`);
  }

  return url;
}
