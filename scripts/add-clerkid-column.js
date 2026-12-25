const { Client } = require('pg');

async function main() {
  const client = new Client({ connectionString: process.env.DATABASE_URL });
  await client.connect();

  try {
    await client.query(
      'ALTER TABLE "User" ADD COLUMN IF NOT EXISTS "clerkId" TEXT'
    );
    await client.query(
      'CREATE UNIQUE INDEX IF NOT EXISTS "User_clerkId_key" ON "User"("clerkId")'
    );

    const { rows } = await client.query(
      `SELECT column_name FROM information_schema.columns
       WHERE table_name = 'User' AND column_name = 'clerkId'`
    );
    console.log('clerkId column:', rows);
  } finally {
    await client.end();
  }
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
