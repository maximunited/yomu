#!/usr/bin/env node
/**
 * Conditionally apply committed Prisma migrations (additive: `db migrate` never
 * invents a change, and refuses a database that has drifted from the schema).
 * Skips if SKIP_DB_PUSH environment variable is set
 */

const { spawnSync } = require('child_process');

if (process.env.SKIP_DB_PUSH || process.env.VERCEL) {
  console.log(
    '⏭️  Skipping database migration (SKIP_DB_PUSH or VERCEL is set)'
  );
  process.exit(0);
}

if (!process.env.DATABASE_URL) {
  console.log('⏭️  Skipping database migration (DATABASE_URL not set)');
  process.exit(0);
}

try {
  console.log('📦 Applying Prisma migrations...');

  const result = spawnSync('npm run db:migrate', {
    stdio: 'inherit',
    shell: true,
  });

  if (result.status !== 0) {
    throw new Error(`Prisma db migrate failed with exit code ${result.status}`);
  }

  console.log('✅ Database migration completed');
} catch (error) {
  console.error('❌ Database migration failed');
  process.exit(1);
}
