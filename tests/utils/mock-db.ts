import contract from '@/prisma/contract.json';

/**
 * Chainable stand-in for the Prisma 8 client.
 *
 * Builder calls (`where`, `include`, `select`, ...) are recorded, and each
 * terminal (`first`, `all`, `updateFirst`, ...) is a jest.fn that receives the
 * whole query as one object, so tests can assert on it:
 *
 *   models.User.updateFirst.mockResolvedValue(user);
 *   expect(models.User.updateFirst).toHaveBeenCalledWith({
 *     where: { id: 'u1' },
 *     data: { name: 'Dana' },
 *   });
 */
type Query = Record<string, unknown>;
type Condition = Record<string, unknown>;
type Callback = (arg: unknown) => unknown;

const READS = ['first', 'all', 'aggregate', 'deleteFirst', 'deleteAndCount'];
const WRITES = ['create', 'updateFirst', 'updateAndCount'];
const TERMINALS = [...READS, ...WRITES, 'upsert'] as const;

export type MockModel = Record<(typeof TERMINALS)[number], jest.Mock>;
export type MockModels = Record<
  keyof typeof contract.domain.namespaces.public.models,
  MockModel
>;

const fields = new Proxy(
  {},
  {
    get: (_target, field: string) => ({
      eq: (value: unknown) => ({ [field]: value }),
      in: (value: unknown) => ({ [field]: { in: value } }),
      gte: (value: unknown) => ({ [field]: { gte: value } }),
      lt: (value: unknown) => ({ [field]: { lt: value } }),
      isNotNull: () => ({ [field]: { not: null } }),
      asc: () => ({ [field]: 'asc' }),
      desc: () => ({ [field]: 'desc' }),
    }),
  }
);

/** Replaces the operators of `@prisma/orm-postgres/orm-client`. */
export const mockOperators = {
  and: (...conditions: Condition[]) => mergeConditions(conditions),
  or: (...conditions: Condition[]) => ({ OR: conditions }),
};

function mergeConditions(conditions: Condition[]): Condition {
  const merged: Condition = {};
  for (const condition of conditions) {
    for (const [key, value] of Object.entries(condition)) {
      // The real client rejects undefined filter values instead of ignoring them
      if (value === undefined) {
        throw new Error(`Filter on "${key}" is undefined`);
      }
      const previous = merged[key];
      merged[key] =
        isPlainObject(previous) && isPlainObject(value)
          ? { ...previous, ...value }
          : value;
    }
  }
  return merged;
}

function isPlainObject(value: unknown): value is Condition {
  return (
    typeof value === 'object' &&
    value !== null &&
    Object.getPrototypeOf(value) === Object.prototype
  );
}

function builder(query: Query, terminals: Partial<MockModel>) {
  const next = (change: Query) => builder({ ...query, ...change }, terminals);
  const resolve = (arg: unknown) =>
    typeof arg === 'function' ? (arg as Callback)(fields) : arg;

  const chain: Record<string, unknown> = {
    query,
    where: (condition: unknown) =>
      next({
        where: mergeConditions([
          (query.where as Condition) ?? {},
          resolve(condition) as Condition,
        ]),
      }),
    select: (...names: string[]) =>
      next({ select: Object.fromEntries(names.map((name) => [name, true])) }),
    include: (relation: string, refine?: Callback) => {
      const nested = refine
        ? (refine(builder({}, {})) as { query: Query }).query
        : true;
      return next({
        include: { ...(query.include as Query), [relation]: nested },
      });
    },
    orderBy: (order: Callback) => next({ orderBy: resolve(order) }),
    forUpdate: () => next({ forUpdate: true }),
  };
  for (const name of READS) {
    chain[name] = () => terminals[name as keyof MockModel]!(query);
  }
  for (const name of WRITES) {
    chain[name] = (data: unknown) =>
      terminals[name as keyof MockModel]!({ ...query, data });
  }
  chain.upsert = (args: Query) => terminals.upsert!({ ...query, ...args });
  return chain;
}

export function createMockDb() {
  const models = {} as MockModels;
  const collections: Record<string, unknown> = {};
  for (const name of Object.keys(contract.domain.namespaces.public.models)) {
    const terminals = Object.fromEntries(
      TERMINALS.map((terminal) => [terminal, jest.fn()])
    ) as MockModel;
    models[name as keyof MockModels] = terminals;
    collections[name] = builder({}, terminals);
  }
  const orm = { public: collections };
  return {
    models,
    orm,
    execute: jest.fn(),
    transaction: jest.fn(async (run: Callback) => run({ orm })),
  };
}

export type MockDb = ReturnType<typeof createMockDb>;

/** The mocked client that jest.setup.js installs as `@/prisma/db`. */
export function getMockDb(): MockDb {
  return jest.requireMock('@/prisma/db').db;
}
