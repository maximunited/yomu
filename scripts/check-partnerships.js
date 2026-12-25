const { or } = require('@prisma/orm-postgres/orm-client');
const { createPrismaClient, disconnectPrisma } = require('./prisma-client');

const db = createPrismaClient();

async function checkPartnerships() {
  try {
    // Check existing partnerships
    const partnerships = await db.orm.public.BrandPartnership.include(
      'brandA',
      (brandA) => brandA.select('name')
    )
      .include('brandB', (brandB) => brandB.select('name'))
      .all();

    console.log('Existing partnerships:', partnerships.length);
    partnerships.forEach((p) => {
      console.log(`- ${p.brandA.name} <-> ${p.brandB.name}`);
    });

    // Get all DREAM CARD brands
    const dreamCardBrands = await db.orm.public.Brand.where((row) =>
      or(
        row.name.eq('Terminal X'),
        row.name.eq('Billabong'),
        row.name.eq('Laline'),
        row.name.eq("The Children's Place"),
        row.name.eq('Aerie'),
        row.name.eq('American Eagle'),
        row.name.eq('Mango'),
        row.name.eq('Fox Home'),
        row.name.eq('Fox')
      )
    )
      .select('id', 'name')
      .all();

    console.log('\nDREAM CARD brands found:');
    dreamCardBrands.forEach((b) => console.log(`- ${b.name} (${b.id})`));
  } catch (error) {
    console.error('Error:', error);
  } finally {
    await disconnectPrisma();
  }
}

checkPartnerships();
