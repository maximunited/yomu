/* eslint-disable @typescript-eslint/no-explicit-any */
import { getMockDb } from '../../utils/mock-db';
import { PATCH, DELETE } from '@/app/api/admin/benefits/[id]/route';

jest.mock('@/lib/admin-auth', () => ({
  requireAdmin: jest.fn(() =>
    Promise.resolve({ ok: true, userId: 'user_admin' })
  ),
}));
describe('/api/admin/benefits/[id]', () => {
  const { models } = getMockDb();
  const { requireAdmin } = require('@/lib/admin-auth');

  beforeEach(() => {
    requireAdmin.mockResolvedValue({ ok: true, userId: 'user_admin' });
  });

  it('PATCH updates isActive', async () => {
    models.Benefit.updateFirst.mockResolvedValueOnce({
      id: 'b1',
      isActive: false,
    });
    const req = new Request('http://localhost', {
      method: 'PATCH',
      body: JSON.stringify({ isActive: false }),
    } as any) as any;
    const res = await PATCH(req, { params: Promise.resolve({ id: 'b1' }) });
    const json = await res.json();
    expect(res.status).toBe(200);
    expect(json).toMatchObject({ id: 'b1', isActive: false });
  });

  it('PATCH rejects wrongly typed fields without writing', async () => {
    models.Benefit.updateFirst.mockClear();
    const res = await PATCH(
      new Request('http://localhost', {
        method: 'PATCH',
        body: JSON.stringify({ isActive: 'off' }),
      } as any) as any,
      { params: Promise.resolve({ id: 'b1' }) }
    );
    expect(res.status).toBe(400);
    expect(models.Benefit.updateFirst).not.toHaveBeenCalled();
  });

  it('DELETE removes notifications and benefit', async () => {
    models.Notification.deleteAndCount.mockResolvedValueOnce({});
    models.Benefit.deleteFirst.mockResolvedValueOnce({
      id: 'b1',
    });
    const req = new Request('http://localhost', {
      method: 'DELETE',
    } as any) as any;
    const res = await DELETE(req, { params: Promise.resolve({ id: 'b1' }) });
    expect(res.status).toBe(200);
    expect(models.Notification.deleteAndCount).toHaveBeenCalled();
    expect(models.Benefit.deleteFirst).toHaveBeenCalled();
  });

  it('returns 403 when not admin', async () => {
    const { NextResponse } = require('next/server');
    requireAdmin.mockResolvedValueOnce({
      ok: false,
      response: NextResponse.json({ error: 'Forbidden' }, { status: 403 }),
    });
    const req = new Request('http://localhost', {
      method: 'PATCH',
      body: JSON.stringify({ isActive: false }),
    } as any) as any;
    const res = await PATCH(req, { params: Promise.resolve({ id: 'b1' }) });
    expect(res.status).toBe(403);
  });
});
