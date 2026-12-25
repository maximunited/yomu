import { NextResponse } from 'next/server';
import { db } from '@/prisma/db';

export async function GET() {
  try {
    const brands = await db.orm.public.Brand.where({ isActive: true })
      .include('partnershipsFrom', (partnership) =>
        partnership.include('brandB')
      )
      .include('partnershipsTo', (partnership) => partnership.include('brandA'))
      .orderBy((brand) => brand.name.asc())
      .all();

    // Transform brands to include partner brands in a usable format
    const transformedBrands = brands.map((brand) => {
      const partnerBrands: Array<{
        id: string;
        name: string;
        isActive: boolean;
        logoUrl: string;
        category: string;
        description: string | null;
        website: string;
        actionUrl: string | null;
        actionType: string | null;
        actionLabel: string | null;
        createdAt: Date;
        updatedAt: Date;
      }> = [];

      // Add partners where this brand is brandA
      brand.partnershipsFrom.forEach((partnership) => {
        if (partnership.brandB && partnership.brandB.isActive) {
          partnerBrands.push(partnership.brandB);
        }
      });

      // Add partners where this brand is brandB
      brand.partnershipsTo.forEach((partnership) => {
        if (partnership.brandA && partnership.brandA.isActive) {
          partnerBrands.push(partnership.brandA);
        }
      });

      return {
        ...brand,
        partnerBrands,
        // Keep old field names for backward compatibility during transition
        childBrands: partnerBrands,
        parentBrand: null,
      };
    });

    return NextResponse.json(transformedBrands);
  } catch (error) {
    console.error('Error fetching brands:', error);
    return NextResponse.json(
      { message: 'internalServerError' },
      { status: 500 }
    );
  }
}
