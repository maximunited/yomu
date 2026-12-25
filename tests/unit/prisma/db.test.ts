/**
 * App database client (src/prisma/db.ts) with the driver mocked. Real queries
 * are covered by the integration scripts.
 */
export {};

const mockPostgres = jest.fn(() => ({ orm: { public: {} } }));

jest.unmock('@/prisma/db');
jest.mock('@prisma/orm-postgres/runtime', () => ({
  __esModule: true,
  default: mockPostgres,
}));
jest.mock('@prisma/orm-postgres/static', () => ({
  contractFromJson: (json: unknown) => json,
}));

describe('prisma db module', () => {
  const originalUrl = process.env.DATABASE_URL;
  const globals = globalThis as { prisma8?: unknown };

  beforeEach(() => {
    jest.resetModules();
    jest.clearAllMocks();
    delete globals.prisma8;
  });

  afterAll(() => {
    process.env.DATABASE_URL = originalUrl;
    delete globals.prisma8;
  });

  it('throws a clear error when DATABASE_URL is missing', () => {
    delete process.env.DATABASE_URL;
    expect(() => require('@/prisma/db')).toThrow(
      'DATABASE_URL environment variable is not set'
    );
  });

  it('connects to DATABASE_URL with the emitted contract', () => {
    process.env.DATABASE_URL = 'postgresql://u:p@localhost:5432/db';
    const contract = require('@/prisma/contract.json');

    expect(require('@/prisma/db').db).toBeDefined();
    expect(mockPostgres).toHaveBeenCalledWith({
      contract,
      url: 'postgresql://u:p@localhost:5432/db',
    });
  });

  it('reuses the client when the module is reloaded in development', () => {
    process.env.DATABASE_URL = 'postgresql://u:p@localhost:5432/db';
    const first = require('@/prisma/db').db;
    jest.resetModules();

    expect(require('@/prisma/db').db).toBe(first);
    expect(mockPostgres).toHaveBeenCalledTimes(1);
  });

  it('exposes the models the app queries', () => {
    const { models } = require('@/prisma/contract.json').domain.namespaces
      .public;
    expect(Object.keys(models)).toEqual(
      expect.arrayContaining(['User', 'Brand', 'Benefit', 'UserMembership'])
    );
  });
});
