/* eslint-disable @typescript-eslint/no-explicit-any */
import { getMockDb } from '../../utils/mock-db';
import { GET as GET_LIST, POST } from '@/app/api/admin/benefits/route';

jest.mock('@/lib/admin-auth', () => ({
  requireAdmin: jest.fn(() =>
    Promise.resolve({ ok: true, userId: 'user_admin' })
  ),
}));
describe('/api/admin/benefits', () => {
  const { models } = getMockDb();
  const { requireAdmin } = require('@/lib/admin-auth');

  beforeEach(() => {
    requireAdmin.mockResolvedValue({ ok: true, userId: 'user_admin' });
  });

  it('GET returns all benefits', async () => {
    models.Benefit.all.mockResolvedValueOnce([{ id: 'x1' }]);
    const res = await GET_LIST();
    const json = await res.json();
    expect(res.status).toBe(200);
    expect(json).toEqual([{ id: 'x1' }]);
  });

  it('POST creates a benefit', async () => {
    models.Benefit.create.mockResolvedValueOnce({
      id: 'new1',
    });
    const req = new Request('http://localhost', {
      method: 'POST',
      body: JSON.stringify({
        brandId: 'b1',
        title: 'T',
        description: 'D',
        redemptionMethod: 'M',
        validityType: 'birthday',
        isFree: true,
        isActive: true,
      }),
    } as any) as any;
    const res = await POST(req);
    const json = await res.json();
    expect(res.status).toBe(201);
    expect(json).toEqual({ id: 'new1' });
  });

  it('POST rejects wrongly typed fields without writing', async () => {
    models.Benefit.create.mockClear();
    const res = await POST(
      new Request('http://localhost', {
        method: 'POST',
        body: JSON.stringify({
          title: 'T',
          isFree: 'yes',
          validityDuration: '7',
        }),
      } as any) as any
    );
    expect(res.status).toBe(400);
    expect((await res.json()).fields).toEqual(['validityDuration', 'isFree']);
    expect(models.Benefit.create).not.toHaveBeenCalled();
  });

  it('returns 401 when unauthenticated', async () => {
    const { NextResponse } = require('next/server');
    requireAdmin.mockResolvedValueOnce({
      ok: false,
      response: NextResponse.json({ error: 'Unauthorized' }, { status: 401 }),
    });
    const res = await GET_LIST();
    expect(res.status).toBe(401);
  });

  it('returns 403 when not admin', async () => {
    const { NextResponse } = require('next/server');
    requireAdmin.mockResolvedValueOnce({
      ok: false,
      response: NextResponse.json({ error: 'Forbidden' }, { status: 403 }),
    });
    const res = await GET_LIST();
    expect(res.status).toBe(403);
  });
});
