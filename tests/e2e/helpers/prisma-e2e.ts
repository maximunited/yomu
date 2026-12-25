import postgres from '@prisma/orm-postgres/runtime';
import { contractFromJson } from '@prisma/orm-postgres/static';

import type { Contract } from '../../../src/prisma/contract.d.js';
import contractJson from '../../../src/prisma/contract.json' with { type: 'json' };
import { assertE2EDbWriteAllowed } from './e2e-db-guard';

function createE2EDb(url: string) {
  return postgres({ contract: contractFromJson<Contract>(contractJson), url });
}

let db: ReturnType<typeof createE2EDb> | undefined;

/**
 * Shared Prisma client for Playwright setup / fixtures (not the Next.js singleton).
 * Fail-closed: requires E2E_ALLOW_DB_SEED=1 and a local (or explicitly allowed remote) DATABASE_URL.
 */
export function getE2EPrisma(): ReturnType<typeof createE2EDb> {
  assertE2EDbWriteAllowed();

  db ??= createE2EDb(process.env.DATABASE_URL!);
  return db;
}

export async function disconnectE2EPrisma(): Promise<void> {
  const current = db;
  db = undefined;
  await current?.close();
}
