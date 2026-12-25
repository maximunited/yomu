import { NextRequest, NextResponse } from 'next/server';
import { requireAdmin } from '@/lib/admin-auth';
import { db } from '@/prisma/db';

export async function GET() {
  try {
    const gate = await requireAdmin();
    if (!gate.ok) return gate.response;

    // Return all benefits for admin (including inactive)
    const benefits = await db.orm.public.Benefit.orderBy((benefit) =>
      benefit.updatedAt.desc()
    ).all();

    return NextResponse.json(benefits);
  } catch (error) {
    console.error('Error listing benefits:', error);
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    );
  }
}

export async function POST(request: NextRequest) {
  try {
    const gate = await requireAdmin();
    if (!gate.ok) return gate.response;

    const body = await request.json();

    const newBenefit = await db.orm.public.Benefit.create({
      brandId: body.brandId,
      title: body.title,
      description: body.description,
      termsAndConditions: body.termsAndConditions,
      termsUrl: body.termsUrl,
      redemptionMethod: body.redemptionMethod,
      promoCode: body.promoCode,
      url: body.url,
      validityType: body.validityType,
      validityDuration: body.validityDuration,
      isFree: body.isFree ?? true,
      isActive: body.isActive ?? true,
    });

    return NextResponse.json(newBenefit, { status: 201 });
  } catch (error) {
    console.error('Error creating benefit:', error);
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    );
  }
}
