# Prisma

YomU uses Prisma 8 with PostgreSQL. There is no generate step: the client reads
`src/prisma/contract.json` and `contract.d.ts`, which are emitted from
`prisma/schema.prisma` and committed.

| Path                      | What it is                                               |
| ------------------------- | -------------------------------------------------------- |
| `prisma/schema.prisma`    | The schema. Edit this.                                   |
| `prisma.config.ts`        | CLI config (reads `.env.local`, then `.env`)             |
| `src/prisma/contract.*`   | Emitted from the schema. Never edit or format by hand.   |
| `src/prisma/db.ts`        | App client: `import { db } from '@/prisma/db'`           |
| `scripts/prisma-client.js`| Client for Node scripts and integration tests            |
| `migrations/`             | Migrations. Hashed, so never edit or format by hand.     |
| `tests/utils/mock-db.ts`  | Mock client that `jest.setup.js` installs for unit tests |

## Changing the schema

1. Edit `prisma/schema.prisma`
2. `npm run prisma:contract`
3. `npx prisma migration plan --name add-some-field`. It works offline, and
   refuses to drop data unless you say so with `--delete` or `--rename`
4. Review the new folder in `migrations/app/`, then `npm run db:migrate`
5. Commit the schema, the contract and the migration together

CI runs `npm run prisma:check`, which fails when step 2 or 3 was skipped.

## Setting up a database

`npm run db:migrate` covers both cases:

- **Empty database**: creates every table.
- **Existing database made by Prisma 7**: finds the tables already there and
  only records the contract signature. If the tables do not match the schema it
  stops and names the difference.

It never drops tables or columns that the schema does not mention.

## Deploying the Prisma 8 release

Vercel builds never change the database, so production needed these steps by
hand, once (done on 2026-12-26):

1. Check, read-only: `npx prisma db verify --schema-only`. It must pass. If a
   column is missing, add it with an additive `ALTER TABLE` and check again.
2. Sign: `npx prisma db sign --no-advance-ref`. This adds a `prisma` schema that
   holds Prisma's own records. It does not change application tables.
3. Deploy the app.
4. Confirm: `npx prisma db verify`.

Run them with `DATABASE_URL` set to the production database. The app also works
before step 2, but logs `CONTRACT.SIGNATURE_MISSING`.

Prisma 7 can still use a signed database, so rolling the app back is safe.

## Which database is used

| Where             | Variable               | Neon branch   |
| ----------------- | ---------------------- | ------------- |
| Production        | `DATABASE_URL`         | `main` (live) |
| Vercel previews   | `PREVIEW_DATABASE_URL` | `development` |
| Local development | `.env.local`           | `development` |

Previews never fall back to the live database. `development` started as a copy
of the live data and has its own password. A migration in a PR needs
`npm run db:migrate` locally, which also updates the previews' database.

To run a command against production, pass its URL for that command only:

```bash
DATABASE_URL="$(neon connection-string main --project-id <project-id>)" npm run db:migrate
```

## Deploying a schema change

Run `npm run db:migrate` against production **before** merging to `master`.

Production builds on Vercel check this, read-only
(`scripts/postbuild-database.js`). If the live tables do not match the schema,
the build fails and the previous deployment stays live. Migrate, then redeploy.
Previews are not checked. `buildCommand` in
`vercel.json` must stay `npm run build`: a plain `next build` skips the check. `SKIP_DB_VERIFY=1` in Vercel bypasses the check.

## Legacy password column

The Prisma 7 migration that dropped the legacy `User.password` column is gone
with `prisma/migrations`. If a database still has the column it is harmless. To
drop it: `ALTER TABLE "User" DROP COLUMN IF EXISTS "password";`

## Query notes

- `updateFirst()` and `deleteFirst()` return `null` when nothing matches. Wrap
  them in `requireRow()` (`src/lib/require-row.ts`) when that is an error.
- Filters reject `undefined`. Data passed to `create` or `updateFirst` ignores it.
- A unique violation is `error.sqlState === '23505'`.
- Values are not type-checked at run time: PostgreSQL converts what it can, so
  `'7'` is accepted for an integer. Validate request bodies in the route with
  `findInvalidFields()` (`src/lib/field-types.ts`).
