/* eslint-disable @typescript-eslint/no-require-imports */
import { getMockDb } from '../../utils/mock-db';
import { NextRequest } from 'next/server';
import { GET } from '@/app/api/test-prisma/route';

jest.mock('@/lib/admin-auth', () => ({
  requireAdmin: jest.fn(),
}));

const createMockRequest = () => {
  return new NextRequest('http://localhost:3000/api/test-prisma');
};

describe('/api/test-prisma', () => {
  const { models } = getMockDb();
  const { requireAdmin } = require('@/lib/admin-auth');

  beforeEach(() => {
    jest.clearAllMocks();
    requireAdmin.mockResolvedValue({ ok: true, userId: 'admin_1' });
  });

  it('should return 401 when unauthenticated', async () => {
    const { NextResponse } = require('next/server');
    requireAdmin.mockResolvedValue({
      ok: false,
      response: NextResponse.json({ error: 'Unauthorized' }, { status: 401 }),
    });

    const response = await GET(createMockRequest());
    expect(response.status).toBe(401);
    expect(models.Brand.aggregate).not.toHaveBeenCalled();
  });

  it('should return 403 when authenticated but not admin', async () => {
    const { NextResponse } = require('next/server');
    requireAdmin.mockResolvedValue({
      ok: false,
      response: NextResponse.json({ error: 'Forbidden' }, { status: 403 }),
    });

    const response = await GET(createMockRequest());
    expect(response.status).toBe(403);
    expect(models.Brand.aggregate).not.toHaveBeenCalled();
  });

  it('should return success response when database connection works', async () => {
    models.Brand.aggregate.mockResolvedValue({ brandCount: 5 });

    const request = createMockRequest();
    const response = await GET(request);
    const data = await response.json();

    expect(response.status).toBe(200);
    expect(data).toEqual({
      success: true,
      message: 'prismaConnectionSuccess',
      brandCount: 5,
    });
    expect(models.Brand.aggregate).toHaveBeenCalledTimes(1);
  });

  it('should return error response when database connection fails', async () => {
    const mockError = new Error('Database connection failed');
    models.Brand.aggregate.mockRejectedValue(mockError);

    const consoleSpy = jest
      .spyOn(console, 'error')
      .mockImplementation(() => {});

    const request = createMockRequest();
    const response = await GET(request);
    const data = await response.json();

    expect(response.status).toBe(500);
    expect(data).toEqual({
      success: false,
      message: 'prismaConnectionFailed',
      error: 'Database connection failed',
    });
    expect(models.Brand.aggregate).toHaveBeenCalledTimes(1);
    expect(consoleSpy).toHaveBeenCalledWith('Prisma test error:', mockError);

    consoleSpy.mockRestore();
  });

  it('should handle non-Error exceptions', async () => {
    models.Brand.aggregate.mockRejectedValue('String error');

    const consoleSpy = jest
      .spyOn(console, 'error')
      .mockImplementation(() => {});

    const request = createMockRequest();
    const response = await GET(request);
    const data = await response.json();

    expect(response.status).toBe(500);
    expect(data).toEqual({
      success: false,
      message: 'prismaConnectionFailed',
      error: 'Unknown error',
    });

    consoleSpy.mockRestore();
  });

  it('should handle zero brand count', async () => {
    models.Brand.aggregate.mockResolvedValue({ brandCount: 0 });

    const request = createMockRequest();
    const response = await GET(request);
    const data = await response.json();

    expect(response.status).toBe(200);
    expect(data).toEqual({
      success: true,
      message: 'prismaConnectionSuccess',
      brandCount: 0,
    });
  });
});
