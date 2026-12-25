/**
 * Dangerous /api/setup contracts: requireAdmin gate (401/403).
 */
/* eslint-disable @typescript-eslint/no-require-imports */
import { getMockDb } from '../../utils/mock-db';
import { GET } from '@/app/api/setup/route';

jest.mock('@/lib/admin-auth', () => ({
  requireAdmin: jest.fn(),
}));

describe('/api/setup security', () => {
  const { models } = getMockDb();
  const { requireAdmin } = require('@/lib/admin-auth');

  beforeEach(() => {
    jest.clearAllMocks();
    requireAdmin.mockResolvedValue({ ok: true, userId: 'admin_1' });
  });

  it('returns 401 when unauthenticated', async () => {
    const { NextResponse } = require('next/server');
    requireAdmin.mockResolvedValue({
      ok: false,
      response: NextResponse.json({ error: 'Unauthorized' }, { status: 401 }),
    });

    const res = await GET();
    expect(requireAdmin).toHaveBeenCalled();
    expect(res.status).toBe(401);
    expect(models.User.aggregate).not.toHaveBeenCalled();
  });

  it('returns 403 when authenticated non-admin', async () => {
    const { NextResponse } = require('next/server');
    requireAdmin.mockResolvedValue({
      ok: false,
      response: NextResponse.json({ error: 'Forbidden' }, { status: 403 }),
    });

    const res = await GET();
    expect(requireAdmin).toHaveBeenCalled();
    expect(res.status).toBe(403);
    expect(models.User.aggregate).not.toHaveBeenCalled();
  });

  it('reaches DB check only when admin', async () => {
    models.User.aggregate.mockResolvedValue({ total: 1 });
    const res = await GET();
    expect(requireAdmin).toHaveBeenCalled();
    expect(res.status).toBe(200);
    expect(models.User.aggregate).toHaveBeenCalledTimes(1);
  });
});
