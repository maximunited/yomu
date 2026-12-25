import { db } from '@/prisma/db';

/** A user's notifications, with the benefit fields `serializeNotification` needs. */
export function notificationsForUser(userId: string) {
  return db.orm.public.Notification.where({ userId }).include(
    'benefit',
    (benefit) =>
      benefit
        .select('id', 'title')
        .include('brand', (brand) => brand.select('name'))
  );
}
