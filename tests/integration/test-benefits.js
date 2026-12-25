const {
  createPrismaClient,
  disconnectPrisma,
} = require('../../scripts/prisma-client');

const db = createPrismaClient();

async function testBenefits() {
  try {
    console.log('Testing benefits...');

    const benefits = await db.orm.public.Benefit.include('brand').all();

    console.log(`Found ${benefits.length} benefits:`);
    benefits.forEach((benefit) => {
      console.log(`- ${benefit.title} (${benefit.brand.name})`);
    });
  } catch (error) {
    console.error('Error:', error);
  } finally {
    await disconnectPrisma();
  }
}

testBenefits();
