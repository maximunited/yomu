import { db } from '@/prisma/db';
import { requireRow } from '@/lib/require-row';
import { clerkClient } from '@clerk/nextjs/server';

export async function getOrCreateUser(clerkUserId: string) {
  let user = await db.orm.public.User.where({ clerkId: clerkUserId }).first();

  if (user) return user;

  const client = await clerkClient();
  const clerkUser = await client.users.getUser(clerkUserId);

  const email = clerkUser.emailAddresses[0]?.emailAddress;
  const name =
    `${clerkUser.firstName ?? ''} ${clerkUser.lastName ?? ''}`.trim();

  if (email) {
    user = await db.orm.public.User.where({ email }).first();
    if (user) {
      // Only link legacy rows that have no Clerk owner yet.
      // Never overwrite an existing clerkId (account takeover).
      if (user.clerkId && user.clerkId !== clerkUserId) {
        throw new Error(
          `Email ${email} is already linked to a different Clerk account`
        );
      }
      if (!user.clerkId) {
        return requireRow(
          await db.orm.public.User.where({ id: user.id }).updateFirst({
            clerkId: clerkUserId,
          }),
          'User'
        );
      }
      return user;
    }
  }

  return db.orm.public.User.create({
    clerkId: clerkUserId,
    email,
    name: name || null,
  });
}
