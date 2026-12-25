import { NextRequest, NextResponse } from 'next/server';
import { db } from '@/prisma/db';
import { requireRow } from '@/lib/require-row';

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const benefitId = id;

    const benefit = await db.orm.public.Benefit.where({ id: benefitId })
      .include('brand', (brand) =>
        brand.select(
          'id',
          'name',
          'logoUrl',
          'website',
          'description',
          'category'
        )
      )
      .first();

    if (!benefit) {
      return NextResponse.json({ message: 'benefitNotFound' }, { status: 404 });
    }

    // Refined to-one includes are typed nullable; brandId is a required FK
    const brand = requireRow(benefit.brand, 'Brand');

    // Transform to match expected format
    const transformedBenefit = {
      id: benefit.id,
      title: benefit.title,
      description: benefit.description,
      brand: {
        name: brand.name,
        logoUrl: brand.logoUrl,
        website: brand.website,
      },
      promoCode: benefit.promoCode,
      url: benefit.url ?? brand.website,
      termsUrl: benefit.termsUrl,
      validityType: benefit.validityType || 'birthday_month',
      validityDuration: benefit.validityDuration,
      redemptionMethod: benefit.redemptionMethod,
      termsAndConditions: benefit.termsAndConditions,
    };

    return NextResponse.json(transformedBenefit);
  } catch (error) {
    console.error('Error fetching benefit:', error);
    return NextResponse.json(
      { message: 'internalServerError' },
      { status: 500 }
    );
  }
}
