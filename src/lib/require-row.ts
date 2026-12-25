/**
 * Prisma 8's `updateFirst()` and `deleteFirst()` resolve to null when nothing
 * matches. Use this where a missing row is an error, not a normal outcome.
 */
export function requireRow<T>(row: T | null, model: string): T {
  if (row === null) {
    throw new Error(`${model} record not found`);
  }
  return row;
}
