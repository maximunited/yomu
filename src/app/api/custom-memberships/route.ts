import { NextRequest, NextResponse } from 'next/server';
import { auth } from '@clerk/nextjs/server';
import { getOrCreateUser } from '@/lib/clerk-user';
import { db } from '@/prisma/db';
import {
  BENEFIT_FIELD_TYPES,
  CUSTOM_MEMBERSHIP_FIELD_TYPES,
  findInvalidFields,
} from '@/lib/field-types';
import { requireRow } from '@/lib/require-row';

// Only these may be changed by the client. Ownership (userId) and relations
// must never come from the request body.
const UPDATABLE_FIELDS = [
  'name',
  'description',
  'category',
  'icon',
  'type',
  'cost',
  'isActive',
] as const;

function pickUpdatableFields(updates: unknown) {
  if (!updates || typeof updates !== 'object') return {};
  return Object.fromEntries(
    UPDATABLE_FIELDS.filter((field) => Object.hasOwn(updates, field)).map(
      (field) => [field, (updates as Record<string, unknown>)[field]]
    )
  );
}

export async function POST(request: NextRequest) {
  try {
    const { userId: clerkUserId } = await auth();
    if (!clerkUserId) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }
    const dbUser = await getOrCreateUser(clerkUserId);
    const userId = dbUser.id;

    const { customMembershipId, benefit } = await request.json();

    if (!customMembershipId || !benefit) {
      return NextResponse.json({ message: 'missingFields' }, { status: 400 });
    }

    const invalidFields = findInvalidFields(benefit, BENEFIT_FIELD_TYPES);
    if (invalidFields.length > 0) {
      return NextResponse.json(
        { message: 'invalidFields', fields: invalidFields },
        { status: 400 }
      );
    }

    // Verify the custom membership belongs to the user
    const customMembership = await db.orm.public.CustomMembership.where({
      id: customMembershipId,
      userId,
    }).first();

    if (!customMembership) {
      return NextResponse.json(
        { message: 'customMembershipNotFound' },
        { status: 404 }
      );
    }

    // Create the benefit
    const createdBenefit = await db.orm.public.CustomBenefit.create({
      customMembershipId: customMembershipId,
      title: benefit.title,
      description: benefit.description,
      termsAndConditions: benefit.termsAndConditions,
      termsUrl: benefit.termsUrl,
      redemptionMethod: benefit.redemptionMethod,
      promoCode: benefit.promoCode,
      url: benefit.url,
      validityType: benefit.validityType,
      validityDuration: benefit.validityDuration,
      isFree: benefit.isFree,
      isActive: true,
    });

    return NextResponse.json({
      message: 'customMembershipCreated',
      benefit: createdBenefit,
    });
  } catch (error) {
    console.error('Error creating custom benefit:', error);
    return NextResponse.json(
      { message: 'internalServerError' },
      { status: 500 }
    );
  }
}

export async function PUT(request: NextRequest) {
  try {
    const { userId: clerkUserId } = await auth();
    if (!clerkUserId) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }
    const dbUser = await getOrCreateUser(clerkUserId);
    const userId = dbUser.id;

    const { customMembershipId, updates } = await request.json();

    if (!customMembershipId) {
      return NextResponse.json(
        { message: 'customMembershipIdRequired' },
        { status: 400 }
      );
    }

    const data = pickUpdatableFields(updates);
    if (Object.keys(data).length === 0) {
      return NextResponse.json({ message: 'missingFields' }, { status: 400 });
    }

    const invalidFields = findInvalidFields(
      data,
      CUSTOM_MEMBERSHIP_FIELD_TYPES
    );
    if (invalidFields.length > 0) {
      return NextResponse.json(
        { message: 'invalidFields', fields: invalidFields },
        { status: 400 }
      );
    }

    // Verify the custom membership belongs to the user
    const customMembership = await db.orm.public.CustomMembership.where({
      id: customMembershipId,
      userId,
    }).first();

    if (!customMembership) {
      return NextResponse.json(
        { message: 'customMembershipNotFound' },
        { status: 404 }
      );
    }

    // Update the custom membership
    const updatedMembership = requireRow(
      await db.orm.public.CustomMembership.where({
        id: customMembershipId,
      }).updateFirst(data),
      'CustomMembership'
    );

    return NextResponse.json({
      message: 'customMembershipUpdated',
      membership: updatedMembership,
    });
  } catch (error) {
    console.error('Error updating custom membership:', error);
    return NextResponse.json(
      { message: 'internalServerError' },
      { status: 500 }
    );
  }
}

export async function DELETE(request: NextRequest) {
  try {
    const { userId: clerkUserId } = await auth();
    if (!clerkUserId) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }
    const dbUser = await getOrCreateUser(clerkUserId);
    const userId = dbUser.id;

    const { searchParams } = new URL(request.url);
    const customMembershipId = searchParams.get('id');

    if (!customMembershipId) {
      return NextResponse.json(
        { message: 'customMembershipIdRequired' },
        { status: 400 }
      );
    }

    // Verify the custom membership belongs to the user
    const customMembership = await db.orm.public.CustomMembership.where({
      id: customMembershipId,
      userId,
    }).first();

    if (!customMembership) {
      return NextResponse.json(
        { message: 'customMembershipNotFound' },
        { status: 404 }
      );
    }

    // Delete the custom membership (this will cascade delete benefits and user memberships)
    requireRow(
      await db.orm.public.CustomMembership.where({
        id: customMembershipId,
      }).deleteFirst(),
      'CustomMembership'
    );

    return NextResponse.json({
      message: 'customMembershipDeleted',
    });
  } catch (error) {
    console.error('Error deleting custom membership:', error);
    return NextResponse.json(
      { message: 'internalServerError' },
      { status: 500 }
    );
  }
}
