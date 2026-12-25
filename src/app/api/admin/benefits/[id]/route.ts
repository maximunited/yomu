import { NextRequest, NextResponse } from 'next/server';
import { requireAdmin } from '@/lib/admin-auth';
import { db } from '@/prisma/db';
import { BENEFIT_FIELD_TYPES, findInvalidFields } from '@/lib/field-types';
import { requireRow } from '@/lib/require-row';

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const gate = await requireAdmin();
    if (!gate.ok) return gate.response;

    const { id } = await params;
    const benefit = await db.orm.public.Benefit.where({ id })
      .include('brand')
      .first();

    if (!benefit) {
      return NextResponse.json({ message: 'benefitNotFound' }, { status: 404 });
    }

    return NextResponse.json(benefit);
  } catch (error) {
    console.error('Error fetching benefit:', error);
    return NextResponse.json(
      { message: 'internalServerError' },
      { status: 500 }
    );
  }
}

export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const gate = await requireAdmin();
    if (!gate.ok) return gate.response;

    const body = await request.json();
    const { id } = await params;

    const invalidFields = findInvalidFields(body, BENEFIT_FIELD_TYPES);
    if (invalidFields.length > 0) {
      return NextResponse.json(
        { message: 'invalidFields', fields: invalidFields },
        { status: 400 }
      );
    }

    const updatedBenefit = requireRow(
      await db.orm.public.Benefit.where({ id }).updateFirst({
        title: body.title,
        description: body.description,
        termsAndConditions: body.termsAndConditions,
        termsUrl: body.termsUrl,
        redemptionMethod: body.redemptionMethod,
        promoCode: body.promoCode,
        url: body.url,
        validityType: body.validityType,
        validityDuration: body.validityDuration,
        isFree: body.isFree,
        isActive: body.isActive,
        brandId: body.brandId,
        verified: body.verified,
        lastChecked:
          typeof body.verified === 'boolean'
            ? body.verified
              ? new Date()
              : null
            : body.lastChecked !== undefined
              ? body.lastChecked
                ? new Date(body.lastChecked)
                : null
              : undefined,
        updatedAt: new Date(),
      }),
      'Benefit'
    );

    return NextResponse.json(updatedBenefit);
  } catch (error) {
    console.error('Error updating benefit:', error);
    return NextResponse.json(
      { message: 'internalServerError' },
      { status: 500 }
    );
  }
}

export async function DELETE(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const gate = await requireAdmin();
    if (!gate.ok) return gate.response;

    const { id } = await params;

    // Delete related notifications first
    await db.orm.public.Notification.where({ benefitId: id }).deleteAndCount();

    // Delete the benefit
    requireRow(
      await db.orm.public.Benefit.where({ id }).deleteFirst(),
      'Benefit'
    );

    return NextResponse.json({ message: 'benefitDeletedSuccessfully' });
  } catch (error) {
    console.error('Error deleting benefit:', error);
    return NextResponse.json(
      { message: 'internalServerError' },
      { status: 500 }
    );
  }
}
