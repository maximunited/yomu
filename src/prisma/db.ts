import postgres from '@prisma/orm-postgres/runtime';
import { contractFromJson } from '@prisma/orm-postgres/static';
import type { Contract } from './contract.d.js';
import contractJson from './contract.json' with { type: 'json' };
import { getDatabaseUrl } from '@/lib/database-url';

/**
 * Prisma client. Run `npm run prisma:contract` after editing
 * prisma/schema.prisma.
 */
function createDb() {
  return postgres({
    contract: contractFromJson<Contract>(contractJson),
    url: getDatabaseUrl(),
  });
}

const globalForDb = globalThis as unknown as {
  prisma8: ReturnType<typeof createDb> | undefined;
};

export const db = globalForDb.prisma8 ?? createDb();

// Reuse the client across hot reloads so dev does not leak connections
if (process.env.NODE_ENV !== 'production') {
  globalForDb.prisma8 = db;
}

export type Db = typeof db;
