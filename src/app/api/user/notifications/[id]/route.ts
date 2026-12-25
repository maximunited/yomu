import { NextRequest, NextResponse } from 'next/server';
import { auth } from '@clerk/nextjs/server';
import { getOrCreateUser } from '@/lib/clerk-user';
import { notificationsForUser } from '@/lib/notification-queries';
import { serializeNotification } from '@/lib/notifications';
import { db } from '@/prisma/db';

export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { userId: clerkUserId } = await auth();
    if (!clerkUserId) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const { id } = await params;
    const body = (await request.json()) as { isRead?: boolean };
    if (body.isRead !== true) {
      return NextResponse.json(
        { error: 'isRead: true is required' },
        { status: 400 }
      );
    }

    const user = await getOrCreateUser(clerkUserId);
    const updatedCount = await db.orm.public.Notification.where({
      id,
      userId: user.id,
    }).updateAndCount({ isRead: true });
    if (updatedCount === 0) {
      return NextResponse.json({ error: 'Not found' }, { status: 404 });
    }

    const updated = await notificationsForUser(user.id).where({ id }).first();
    if (!updated) {
      return NextResponse.json({ error: 'Not found' }, { status: 404 });
    }

    return NextResponse.json({
      notification: serializeNotification(updated),
    });
  } catch (error) {
    console.error('Error updating notification:', error);
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    );
  }
}

export async function DELETE(
  _request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { userId: clerkUserId } = await auth();
    if (!clerkUserId) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const { id } = await params;
    const user = await getOrCreateUser(clerkUserId);
    const deletedCount = await db.orm.public.Notification.where({
      id,
      userId: user.id,
    }).deleteAndCount();

    if (deletedCount === 0) {
      return NextResponse.json({ error: 'Not found' }, { status: 404 });
    }

    return NextResponse.json({ deleted: true });
  } catch (error) {
    console.error('Error deleting notification:', error);
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    );
  }
}
