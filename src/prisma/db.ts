import postgres from '@prisma/orm-postgres/runtime';
import { contractFromJson } from '@prisma/orm-postgres/static';
import type { Contract } from './contract.d.js';
import contractJson from './contract.json' with { type: 'json' };

/**
 * Prisma client. Run `npm run prisma:contract` after editing
 * prisma/schema.prisma.
 */
function createDb() {
  const url = process.env.DATABASE_URL;

  if (!url) {
    throw new Error('DATABASE_URL environment variable is not set');
  }

  return postgres({ contract: contractFromJson<Contract>(contractJson), url });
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
