import { NextRequest, NextResponse } from 'next/server';
import { or } from '@prisma/orm-postgres/orm-client';
import { requireAdmin } from '@/lib/admin-auth';
import { db } from '@/prisma/db';
import { requireRow } from '@/lib/require-row';

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const gate = await requireAdmin();
    if (!gate.ok) return gate.response;

    const { id } = await params;
    const brand = await db.orm.public.Brand.where({ id })
      .include('benefits')
      .include('partnershipsTo', (partnership) => partnership.include('brandA'))
      .include('partnershipsFrom', (partnership) =>
        partnership.include('brandB')
      )
      .first();

    if (!brand) {
      return NextResponse.json({ message: 'benefitNotFound' }, { status: 404 });
    }

    return NextResponse.json(brand);
  } catch (error) {
    console.error('Error fetching brand:', error);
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

    const updatedBrand = requireRow(
      await db.orm.public.Brand.where({ id }).updateFirst({
        name: body.name,
        logoUrl: body.logoUrl,
        website: body.website,
        description: body.description,
        category: body.category,
        actionUrl: body.actionUrl,
        actionType: body.actionType,
        actionLabel: body.actionLabel,
        isActive: body.isActive,
        updatedAt: new Date(),
      }),
      'Brand'
    );

    return NextResponse.json(updatedBrand);
  } catch (error) {
    console.error('Error updating brand:', error);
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

    // Delete related records first
    await db.orm.public.Benefit.where({ brandId: id }).deleteAndCount();

    await db.orm.public.BrandPartnership.where((partnership) =>
      or(partnership.brandAId.eq(id), partnership.brandBId.eq(id))
    ).deleteAndCount();

    await db.orm.public.UserMembership.where({ brandId: id }).deleteAndCount();

    // Delete the brand
    requireRow(await db.orm.public.Brand.where({ id }).deleteFirst(), 'Brand');

    return NextResponse.json({ message: 'brandDeletedSuccessfully' });
  } catch (error) {
    console.error('Error deleting brand:', error);
    return NextResponse.json(
      { message: 'internalServerError' },
      { status: 500 }
    );
  }
}
