import { createRequire } from 'module';
import { db, type Db } from '@/prisma/db';

const require = createRequire(import.meta.url);

const seedModule = require('../../scripts/seed.js') as {
  seed: (options: { mode?: string; brands?: string; db: Db }) => Promise<{
    mode: string;
    brandsCreated: number;
    benefitsProcessed: number;
  }>;
  predefinedBrands: unknown[];
};

/** Seed the catalog with the app's own client, which stays open afterwards. */
export const seed = (options: { mode?: string; brands?: string } = {}) =>
  seedModule.seed({ ...options, db });
export const predefinedBrands = seedModule.predefinedBrands;
