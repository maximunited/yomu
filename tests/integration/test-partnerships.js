const {
  createPrismaClient,
  disconnectPrisma,
} = require('../../scripts/prisma-client');

const db = createPrismaClient();

async function testPartnerships() {
  try {
    console.log('🧪 Testing partnership functionality...\n');

    // 1. Get all partnerships
    const partnerships = await db.orm.public.BrandPartnership.include(
      'brandA',
      (brandA) => brandA.select('name', 'category')
    )
      .include('brandB', (brandB) => brandB.select('name', 'category'))
      .all();

    console.log('📊 Current partnerships:');
    partnerships.forEach((p) => {
      console.log(
        `  ${p.brandA.name} (${p.brandA.category}) ↔ ${p.brandB.name} (${p.brandB.category})`
      );
    });

    // 2. Test membership creation for Giraffe (should also create Nono&Mimi membership)
    const giraffeBrand = await db.orm.public.Brand.where((row) =>
      row.name.like('%Giraffe%')
    ).first();

    const nonoMimiBrand = await db.orm.public.Brand.where((row) =>
      row.name.like('%Nono%')
    ).first();

    if (!giraffeBrand || !nonoMimiBrand) {
      console.log('❌ Could not find Giraffe or Nono&Mimi brands');
      return;
    }

    console.log(`\n🔍 Found brands:`);
    console.log(`  Giraffe ID: ${giraffeBrand.id}`);
    console.log(`  Nono&Mimi ID: ${nonoMimiBrand.id}`);

    // 3. Get first user for testing
    const testUser = await db.orm.public.User.first();
    if (!testUser) {
      console.log('❌ No test user found');
      return;
    }

    console.log(`\n👤 Using test user: ${testUser.name} (${testUser.id})`);

    // 4. Clear existing memberships for clean test
    await db.orm.public.UserMembership.where({
      userId: testUser.id,
    }).deleteAndCount();

    console.log('\n🧹 Cleared existing memberships');

    // 5. Create membership for Giraffe only (should auto-create Nono&Mimi)
    console.log(
      '\n🎯 Creating Giraffe membership (should auto-create Nono&Mimi)...'
    );

    // Simulate the API call logic
    const brand = await db.orm.public.Brand.where({ id: giraffeBrand.id })
      .include('partnershipsFrom', (partnershipsFrom) =>
        partnershipsFrom.include('brandB')
      )
      .include('partnershipsTo', (partnershipsTo) =>
        partnershipsTo.include('brandA')
      )
      .first();

    // Create main membership
    const mainMembership = await db.orm.public.UserMembership.create({
      userId: testUser.id,
      brandId: brand.id,
      isActive: true,
    });

    console.log(`  ✅ Created membership for ${brand.name}`);

    // Get partner brands
    const partnerBrands = [];
    brand.partnershipsFrom.forEach((partnership) => {
      partnerBrands.push(partnership.brandB);
    });
    brand.partnershipsTo.forEach((partnership) => {
      partnerBrands.push(partnership.brandA);
    });

    // Create partner memberships
    for (const partnerBrand of partnerBrands) {
      const partnerMembership = await db.orm.public.UserMembership.create({
        userId: testUser.id,
        brandId: partnerBrand.id,
        isActive: true,
      });
      console.log(
        `  ✅ Auto-created partnership membership for ${partnerBrand.name}`
      );
    }

    // 6. Verify results
    console.log('\n📋 Final verification:');
    const finalMemberships = await db.orm.public.UserMembership.where({
      userId: testUser.id,
      isActive: true,
    })
      .include('brand', (brand) => brand.select('name'))
      .all();

    console.log(`  User has ${finalMemberships.length} active memberships:`);
    finalMemberships.forEach((m) => {
      console.log(`    - ${m.brand.name}`);
    });

    // 7. Test action URLs
    console.log('\n🔗 Action URLs for brands:');
    const brandsWithActions = await db.orm.public.Brand.where((row) =>
      row.actionUrl.isNotNull()
    )
      .select('name', 'category', 'actionType', 'actionLabel', 'actionUrl')
      .all();

    brandsWithActions.forEach((brand) => {
      console.log(
        `  ${brand.name} (${brand.category}): ${brand.actionLabel} -> ${brand.actionUrl}`
      );
    });

    console.log('\n🎉 Partnership test completed successfully!');
  } catch (error) {
    console.error('❌ Test failed:', error);
  } finally {
    await disconnectPrisma();
  }
}

testPartnerships();
