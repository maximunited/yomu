const { and, or } = require('@prisma/orm-postgres/orm-client');
const {
  createPrismaClient,
  disconnectPrisma,
} = require('../../scripts/prisma-client');

const db = createPrismaClient();

async function testMultiBrandPartnerships() {
  try {
    console.log('🧪 Testing multi-brand partnership capabilities...\n');

    // 1. Current partnership analysis
    console.log('1️⃣ Current partnerships:');
    const partnerships = await db.orm.public.BrandPartnership.include(
      'brandA',
      (brandA) => brandA.select('name', 'category')
    )
      .include('brandB', (brandB) => brandB.select('name', 'category'))
      .all();

    partnerships.forEach((p) => {
      console.log(`  ${p.brandA.name} ↔ ${p.brandB.name}`);
    });

    // 2. Create a multi-brand partnership scenario
    console.log('\n2️⃣ Creating multi-brand partnership scenario:');
    console.log(
      "Scenario: Food delivery partnership - KFC + McDonald's + באקרו"
    );

    // Find the brands
    const kfc = await db.orm.public.Brand.where((row) =>
      row.name.like('%KFC%')
    ).first();
    const mcdonalds = await db.orm.public.Brand.where((row) =>
      row.name.like('%McDonald%')
    ).first();
    const buckaroo = await db.orm.public.Brand.where((row) =>
      row.name.like('%באקרו%')
    ).first();

    if (!kfc || !mcdonalds || !buckaroo) {
      console.log('❌ Could not find all required brands');
      console.log(
        'Available brands:',
        [kfc?.name, mcdonalds?.name, buckaroo?.name].filter(Boolean)
      );
      return;
    }

    console.log(
      `Found brands: ${kfc.name}, ${mcdonalds.name}, ${buckaroo.name}`
    );

    // Check for existing partnerships to avoid duplicates
    const existingPartnerships = await db.orm.public.BrandPartnership.where(
      (row) =>
        or(
          row.brandAId.in([kfc.id, mcdonalds.id, buckaroo.id]),
          row.brandBId.in([kfc.id, mcdonalds.id, buckaroo.id])
        )
    ).all();

    // Create partnerships if they don't exist
    const partnershipsToCreate = [];

    // KFC ↔ McDonald's
    if (
      !existingPartnerships.some(
        (p) =>
          (p.brandAId === kfc.id && p.brandBId === mcdonalds.id) ||
          (p.brandAId === mcdonalds.id && p.brandBId === kfc.id)
      )
    ) {
      partnershipsToCreate.push({ brandAId: kfc.id, brandBId: mcdonalds.id });
    }

    // KFC ↔ באקרו
    if (
      !existingPartnerships.some(
        (p) =>
          (p.brandAId === kfc.id && p.brandBId === buckaroo.id) ||
          (p.brandAId === buckaroo.id && p.brandBId === kfc.id)
      )
    ) {
      partnershipsToCreate.push({ brandAId: kfc.id, brandBId: buckaroo.id });
    }

    // McDonald's ↔ באקרו
    if (
      !existingPartnerships.some(
        (p) =>
          (p.brandAId === mcdonalds.id && p.brandBId === buckaroo.id) ||
          (p.brandAId === buckaroo.id && p.brandBId === mcdonalds.id)
      )
    ) {
      partnershipsToCreate.push({
        brandAId: mcdonalds.id,
        brandBId: buckaroo.id,
      });
    }

    // Create the partnerships
    for (const partnership of partnershipsToCreate) {
      await db.orm.public.BrandPartnership.create(partnership);
      console.log(`  ✅ Created partnership between brands`);
    }

    if (partnershipsToCreate.length === 0) {
      console.log('  ℹ️ Partnerships already exist');
    }

    // 3. Test membership creation for one brand (should create memberships for all partners)
    console.log(
      '\n3️⃣ Testing membership creation for KFC (should include all partners):'
    );

    // Get test user
    const testUser = await db.orm.public.User.first();
    if (!testUser) {
      console.log('❌ No test user found');
      return;
    }

    // Clear existing memberships for clean test
    await db.orm.public.UserMembership.where({
      userId: testUser.id,
    }).deleteAndCount();

    // Simulate API membership creation logic for KFC
    const brand = await db.orm.public.Brand.where({ id: kfc.id })
      .include('partnershipsFrom', (partnershipsFrom) =>
        partnershipsFrom.include('brandB')
      )
      .include('partnershipsTo', (partnershipsTo) =>
        partnershipsTo.include('brandA')
      )
      .first();

    // Create main membership
    await db.orm.public.UserMembership.create({
      userId: testUser.id,
      brandId: brand.id,
      isActive: true,
    });
    console.log(`  ✅ Created membership for ${brand.name}`);

    // Get all partner brands
    const partnerBrands = [];
    brand.partnershipsFrom.forEach((partnership) => {
      partnerBrands.push(partnership.brandB);
    });
    brand.partnershipsTo.forEach((partnership) => {
      partnerBrands.push(partnership.brandA);
    });

    // Create partner memberships
    for (const partnerBrand of partnerBrands) {
      await db.orm.public.UserMembership.create({
        userId: testUser.id,
        brandId: partnerBrand.id,
        isActive: true,
      });
      console.log(
        `  ✅ Auto-created partnership membership for ${partnerBrand.name}`
      );
    }

    // 4. Verify the results
    console.log('\n4️⃣ Verification:');

    const finalMemberships = await db.orm.public.UserMembership.where({
      userId: testUser.id,
      isActive: true,
    })
      .include('brand', (brand) => brand.select('name', 'category'))
      .all();

    console.log(
      `User ${testUser.name} now has ${finalMemberships.length} active memberships:`
    );
    finalMemberships.forEach((m) => {
      console.log(`  - ${m.brand.name} (${m.brand.category})`);
    });

    // 5. Test partnership discovery for each brand
    console.log('\n5️⃣ Partnership discovery for each brand:');

    for (const membership of finalMemberships) {
      const brandWithPartners = await db.orm.public.Brand.where({
        id: membership.brandId,
      })
        .include('partnershipsFrom', (partnershipsFrom) =>
          partnershipsFrom.include('brandB', (brandB) => brandB.select('name'))
        )
        .include('partnershipsTo', (partnershipsTo) =>
          partnershipsTo.include('brandA', (brandA) => brandA.select('name'))
        )
        .first();

      const partners = [];
      brandWithPartners.partnershipsFrom.forEach((p) =>
        partners.push(p.brandB.name)
      );
      brandWithPartners.partnershipsTo.forEach((p) =>
        partners.push(p.brandA.name)
      );

      console.log(
        `  ${brandWithPartners.name} → partners: [${partners.join(', ')}]`
      );
    }

    // 6. Test complex scenario: What if we add a 4th brand?
    console.log('\n6️⃣ Testing with a 4th brand (יומנגס):');

    const yomangus = await db.orm.public.Brand.where((row) =>
      row.name.like('%יומנגס%')
    ).first();
    if (yomangus) {
      console.log(`Adding ${yomangus.name} to the food partnership network`);

      // Connect יומנגס to all existing food partners
      const foodPartners = [kfc, mcdonalds, buckaroo];
      for (const partner of foodPartners) {
        const existingConnection = await db.orm.public.BrandPartnership.where(
          (row) =>
            or(
              and(row.brandAId.eq(yomangus.id), row.brandBId.eq(partner.id)),
              and(row.brandAId.eq(partner.id), row.brandBId.eq(yomangus.id))
            )
        ).first();

        if (!existingConnection) {
          await db.orm.public.BrandPartnership.create({
            brandAId: yomangus.id,
            brandBId: partner.id,
          });
          console.log(`  ✅ Connected ${yomangus.name} ↔ ${partner.name}`);
        }
      }

      // Test membership creation for יומנגס (should create all 4 food brand memberships)
      await db.orm.public.UserMembership.where({
        userId: testUser.id,
      }).deleteAndCount();

      const yomangusBrand = await db.orm.public.Brand.where({ id: yomangus.id })
        .include('partnershipsFrom', (partnershipsFrom) =>
          partnershipsFrom.include('brandB')
        )
        .include('partnershipsTo', (partnershipsTo) =>
          partnershipsTo.include('brandA')
        )
        .first();

      // Create יומנגס membership
      await db.orm.public.UserMembership.create({
        userId: testUser.id,
        brandId: yomangus.id,
        isActive: true,
      });

      // Auto-create all partner memberships
      const allPartners = [];
      yomangusBrand.partnershipsFrom.forEach((p) => allPartners.push(p.brandB));
      yomangusBrand.partnershipsTo.forEach((p) => allPartners.push(p.brandA));

      for (const partner of allPartners) {
        await db.orm.public.UserMembership.create({
          userId: testUser.id,
          brandId: partner.id,
          isActive: true,
        });
      }

      const finalCount = (
        await db.orm.public.UserMembership.where({
          userId: testUser.id,
          isActive: true,
        }).aggregate((row) => ({ total: row.count() }))
      ).total;

      console.log(
        `  🎉 Result: Creating ${yomangus.name} membership auto-created ${finalCount} total memberships!`
      );
    }

    console.log('\n📊 Multi-brand partnership test completed!');
  } catch (error) {
    console.error('❌ Test failed:', error);
  } finally {
    await disconnectPrisma();
  }
}

testMultiBrandPartnerships();
