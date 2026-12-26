#!/usr/bin/env node
/**
 * Database step after `next build`.
 *
 * - Vercel production: read-only check that the live tables match the schema.
 *   A mismatch fails the build, so the previous deployment stays live.
 *   SKIP_DB_VERIFY=1 bypasses it.
 * - Vercel previews: nothing. A PR with a migration would always fail here,
 *   because its migration is not in the shared database yet.
 * - Elsewhere: apply the committed migrations, unless SKIP_DB_PUSH is set or
 *   there is no DATABASE_URL.
 */

const { spawnSync } = require('child_process');

function chooseStep(env) {
  if (env.VERCEL) {
    if (env.VERCEL_ENV !== 'production') {
      return { action: 'skip', reason: 'not a production deployment' };
    }
    if (env.SKIP_DB_VERIFY === '1') {
      return { action: 'skip', reason: 'SKIP_DB_VERIFY=1' };
    }
    return { action: 'verify' };
  }
  if (env.SKIP_DB_PUSH) {
    return { action: 'skip', reason: 'SKIP_DB_PUSH is set' };
  }
  if (!env.DATABASE_URL) {
    return { action: 'skip', reason: 'DATABASE_URL is not set' };
  }
  return { action: 'migrate' };
}

const COMMANDS = {
  // Schema only: a database that is already ahead of the app must still pass.
  verify: 'npx prisma db verify --schema-only',
  migrate: 'npm run db:migrate',
};

// Exit code of `prisma db verify` when the tables do not match the schema.
const DRIFT = 4;

function failureHelp(action, status) {
  if (action === 'migrate') return 'Database migration failed.';
  if (status === DRIFT) {
    return (
      'The production database does not match prisma/schema.prisma. ' +
      'Run `npm run db:migrate` against production, then redeploy. ' +
      'See docs/PRISMA.md.'
    );
  }
  return (
    'Could not check the production database. Check DATABASE_URL and that the ' +
    'database is reachable, or set SKIP_DB_VERIFY=1 to deploy without the check.'
  );
}

function main() {
  const { action, reason } = chooseStep(process.env);
  if (action === 'skip') {
    console.log(`⏭️  Skipping database step (${reason})`);
    return 0;
  }

  console.log(`📦 Database step: ${COMMANDS[action]}`);
  const { status } = spawnSync(COMMANDS[action], {
    stdio: 'inherit',
    shell: true,
  });
  if (status !== 0) {
    console.error(`❌ ${failureHelp(action, status)}`);
    return 1;
  }
  console.log('✅ Database step completed');
  return 0;
}

if (require.main === module) process.exit(main());

module.exports = { chooseStep, failureHelp };
