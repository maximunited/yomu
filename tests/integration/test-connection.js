const {
  createPrismaClient,
  disconnectPrisma,
} = require('../../scripts/prisma-client');

const db = createPrismaClient();

async function simpleTest() {
  try {
    console.log('Testing Prisma connection...');

    const userCount = (
      await db.orm.public.User.aggregate((row) => ({ total: row.count() }))
    ).total;
    console.log(`Users in database: ${userCount}`);

    const benefitCount = (
      await db.orm.public.Benefit.aggregate((row) => ({ total: row.count() }))
    ).total;
    console.log(`Benefits in database: ${benefitCount}`);

    const brandCount = (
      await db.orm.public.Brand.aggregate((row) => ({ total: row.count() }))
    ).total;
    console.log(`Brands in database: ${brandCount}`);
  } catch (error) {
    console.error('Error:', error);
  } finally {
    await disconnectPrisma();
  }
}

simpleTest();
