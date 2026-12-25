const { or } = require('@prisma/orm-postgres/orm-client');
const { createPrismaClient, disconnectPrisma } = require('./prisma-client');

const db = createPrismaClient();

async function createDreamCardPartnerships() {
  try {
    console.log('=== Creating DREAM CARD Brand Partnerships ===');

    // Get all DREAM CARD brands with corrected names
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

    console.log(`Found ${dreamCardBrands.length} DREAM CARD brands:`);
    dreamCardBrands.forEach((b) => console.log(`- ${b.name}`));

    if (dreamCardBrands.length === 0) {
      console.log(
        '❌ No DREAM CARD brands found. Make sure to run the seed script first.'
      );
      return;
    }

    // Clear existing partnerships for DREAM CARD brands
    await db.orm.public.BrandPartnership.where((row) =>
      or(
        row.brandAId.in(dreamCardBrands.map((b) => b.id)),
        row.brandBId.in(dreamCardBrands.map((b) => b.id))
      )
    ).deleteAndCount();
    console.log('✓ Cleared existing DREAM CARD partnerships');

    // Create partnerships between all DREAM CARD brands
    let partnershipsCreated = 0;

    for (let i = 0; i < dreamCardBrands.length; i++) {
      for (let j = i + 1; j < dreamCardBrands.length; j++) {
        const brandA = dreamCardBrands[i];
        const brandB = dreamCardBrands[j];

        await db.orm.public.BrandPartnership.create({
          brandAId: brandA.id,
          brandBId: brandB.id,
        });

        console.log(`✓ Created partnership: ${brandA.name} <-> ${brandB.name}`);
        partnershipsCreated++;
      }
    }

    console.log(`\n=== Summary ===`);
    console.log(`✓ Created ${partnershipsCreated} partnerships`);
    console.log(
      `📊 All ${dreamCardBrands.length} DREAM CARD brands are now linked together`
    );

    // Verify partnerships
    const totalPartnerships = (
      await db.orm.public.BrandPartnership.aggregate((row) => ({
        total: row.count(),
      }))
    ).total;
    console.log(`📈 Total partnerships in database: ${totalPartnerships}`);
  } catch (error) {
    console.error('❌ Error creating partnerships:', error);
  } finally {
    await disconnectPrisma();
  }
}

createDreamCardPartnerships();
