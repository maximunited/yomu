/**
 * Prisma 8 client factory for Node.js scripts.
 * The app itself uses src/prisma/db.ts; both read the same emitted contract.
 */

let cachedDb;

function createPrismaClient() {
  const url = process.env.DATABASE_URL;

  if (!url) {
    throw new Error(
      'DATABASE_URL environment variable is required. Please set it before running this script.'
    );
  }

  if (!cachedDb) {
    // Loaded on use: seed.js pulls this file into the /api/seed bundle, which
    // passes in its own client and never gets here
    const { default: postgres } = require('@prisma/orm-postgres/runtime');
    const { contractFromJson } = require('@prisma/orm-postgres/static');
    const contractJson = require('../src/prisma/contract.json');
    cachedDb = postgres({ contract: contractFromJson(contractJson), url });
  }

  return cachedDb;
}

async function disconnectPrisma() {
  const db = cachedDb;
  cachedDb = undefined;
  await db?.close();
}

module.exports = {
  createPrismaClient,
  disconnectPrisma,
};
