// Prisma 8 CLI (`prisma`). Reads the same schema as Prisma 7, which still owns
// migrations - see prisma7.config.ts.
import { config as loadEnv } from 'dotenv';
import { definePrismaConfig } from 'prisma/config';
import {
  defineConfig as definePostgresConfig,
  postgres16,
  postgresDriver,
  prisma7Schema,
} from '@prisma/orm-postgres/config';

// First match wins; variables already in the environment are never overridden.
loadEnv({ path: ['.env.local', '.env'], quiet: true });

export default definePrismaConfig({
  orm: definePostgresConfig({
    contract: prisma7Schema('prisma/schema.prisma', {
      // Oldest Postgres we run (compose.yml uses postgres:16).
      requiredCapabilities: [...postgres16, ...postgresDriver],
    }),
    output: 'src/prisma',
    db: {
      connection: process.env.DATABASE_URL,
    },
  }),
});
