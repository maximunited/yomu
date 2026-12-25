import { NextRequest, NextResponse } from 'next/server';
import { db } from '@/prisma/db';
import { requireAdmin } from '@/lib/admin-auth';

export async function GET(_request: NextRequest) {
  const gate = await requireAdmin();
  if (!gate.ok) return gate.response;

  try {
    const { brandCount } = await db.orm.public.Brand.aggregate((brand) => ({
      brandCount: brand.count(),
    }));

    return NextResponse.json({
      success: true,
      message: 'prismaConnectionSuccess',
      brandCount,
    });
  } catch (error) {
    console.error('Prisma test error:', error);
    return NextResponse.json(
      {
        success: false,
        message: 'prismaConnectionFailed',
        error: error instanceof Error ? error.message : 'Unknown error',
      },
      { status: 500 }
    );
  }
}
