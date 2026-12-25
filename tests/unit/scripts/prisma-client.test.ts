/**
 * Unit tests for the Prisma client factory used by scripts
 */

export {};

const mockClose = jest.fn();
const mockPostgres = jest.fn(() => ({ orm: {}, close: mockClose }));

jest.mock('@prisma/orm-postgres/runtime', () => ({ default: mockPostgres }));
jest.mock('@prisma/orm-postgres/static', () => ({
  contractFromJson: (json: unknown) => json,
}));

describe('scripts/prisma-client', () => {
  const originalEnv = process.env.DATABASE_URL;
  const load = () => require('../../../scripts/prisma-client');

  beforeEach(() => {
    jest.clearAllMocks();
  });

  afterEach(() => {
    process.env.DATABASE_URL = originalEnv;
    // Reset module registry to clear cached instances
    jest.resetModules();
  });

  describe('createPrismaClient', () => {
    it('should throw error when DATABASE_URL is not set', () => {
      delete process.env.DATABASE_URL;

      expect(() => load().createPrismaClient()).toThrow(
        'DATABASE_URL environment variable is required'
      );
    });

    it('should create one client for DATABASE_URL and reuse it', () => {
      const url = 'postgresql://user:password@localhost:5432/testdb';
      process.env.DATABASE_URL = url;

      const { createPrismaClient } = load();
      const client = createPrismaClient();

      expect(client.orm).toBeDefined();
      expect(createPrismaClient()).toBe(client);
      expect(mockPostgres).toHaveBeenCalledTimes(1);
      expect(mockPostgres).toHaveBeenCalledWith(
        expect.objectContaining({ url })
      );
    });
  });

  describe('disconnectPrisma', () => {
    it('should handle disconnect when no client exists', async () => {
      await expect(load().disconnectPrisma()).resolves.not.toThrow();
      expect(mockClose).not.toHaveBeenCalled();
    });

    it('should close the client and create a new one afterwards', async () => {
      process.env.DATABASE_URL = 'postgresql://user:pw@localhost:5432/testdb';
      const { createPrismaClient, disconnectPrisma } = load();
      createPrismaClient();
      await disconnectPrisma();
      createPrismaClient();

      expect(mockClose).toHaveBeenCalledTimes(1);
      expect(mockPostgres).toHaveBeenCalledTimes(2);
    });
  });
});
