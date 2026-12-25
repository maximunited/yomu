import { NextRequest, NextResponse } from 'next/server';
import { auth } from '@clerk/nextjs/server';
import { getOrCreateUser } from '@/lib/clerk-user';
import { db } from '@/prisma/db';

export async function GET(request: NextRequest) {
  try {
    const { userId: clerkUserId } = await auth();
    if (!clerkUserId) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }
    const user = await getOrCreateUser(clerkUserId);

    const userWithBenefits = await db.orm.public.User.where({ id: user.id })
      .include('usedBenefits', (used) =>
        used
          .include('benefit', (benefit) => benefit.include('brand'))
          .orderBy((u) => u.usedAt.desc())
      )
      .first();

    if (!userWithBenefits) {
      return NextResponse.json({ error: 'User not found' }, { status: 404 });
    }

    return NextResponse.json({ usedBenefits: userWithBenefits.usedBenefits });
  } catch (error) {
    console.error('Error fetching used benefits:', error);
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    );
  }
}

export async function POST(request: NextRequest) {
  try {
    const { userId: clerkUserId } = await auth();
    if (!clerkUserId) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const { benefitId, notes } = await request.json();

    if (!benefitId) {
      return NextResponse.json(
        { error: 'Benefit ID is required' },
        { status: 400 }
      );
    }

    const user = await getOrCreateUser(clerkUserId);

    // Check if benefit exists
    const benefit = await db.orm.public.Benefit.where({
      id: benefitId,
    }).first();

    if (!benefit) {
      return NextResponse.json({ error: 'Benefit not found' }, { status: 404 });
    }

    // Create or update used benefit
    const usedBenefit = await db.orm.public.UsedBenefit.include(
      'benefit',
      (b) => b.include('brand')
    ).upsert({
      conflictOn: ['userId', 'benefitId'],
      update: {
        usedAt: new Date(),
        notes: notes || null,
      },
      create: {
        userId: user.id,
        benefitId: benefitId,
        notes: notes || null,
      },
    });

    return NextResponse.json({ usedBenefit });
  } catch (error) {
    console.error('Error marking benefit as used:', error);
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    );
  }
}
