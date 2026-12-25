import { getMockDb } from '../../utils/mock-db';
import { POST, PUT, DELETE } from '@/app/api/custom-memberships/route';
import { NextRequest } from 'next/server';
import { auth } from '@clerk/nextjs/server';
import { getOrCreateUser } from '@/lib/clerk-user';

// Mock Clerk auth
jest.mock('@clerk/nextjs/server', () => ({
  auth: jest.fn(() => Promise.resolve({ userId: 'user_test123' })),
}));

// Mock clerk-user helper
jest.mock('@/lib/clerk-user', () => ({
  getOrCreateUser: jest.fn(() =>
    Promise.resolve({
      id: 'user1',
      clerkId: 'user_test123',
      email: 'test@example.com',
      name: 'Test User',
    })
  ),
}));

describe('/api/custom-memberships', () => {
  const { models } = getMockDb();

  beforeEach(() => {
    jest.clearAllMocks();
    (auth as jest.Mock).mockResolvedValue({ userId: 'user_test123' });
    (getOrCreateUser as jest.Mock).mockResolvedValue({
      id: 'user1',
      clerkId: 'user_test123',
      email: 'test@example.com',
      name: 'Test User',
    });
  });

  describe('POST', () => {
    it('should create a custom benefit', async () => {
      const mockCustomMembership = {
        id: 'custom1',
        userId: 'user1',
        name: 'Custom Brand',
      };

      const mockBenefit = {
        title: 'Custom Benefit',
        description: 'Custom description',
        redemptionMethod: 'online',
        validityType: 'birthday_month',
      };

      const mockCreatedBenefit = {
        id: 'benefit1',
        customMembershipId: 'custom1',
        ...mockBenefit,
        isActive: true,
      };

      models.CustomMembership.first.mockResolvedValue(mockCustomMembership);
      models.CustomBenefit.create.mockResolvedValue(mockCreatedBenefit);

      const request = new NextRequest(
        'http://localhost:3000/api/custom-memberships',
        {
          method: 'POST',
          body: JSON.stringify({
            customMembershipId: 'custom1',
            benefit: mockBenefit,
          }),
        }
      );

      const response = await POST(request);
      const data = await response.json();

      expect(response.status).toBe(200);
      expect(data.message).toBe('customMembershipCreated');
      expect(data.benefit).toEqual(mockCreatedBenefit);
      expect(models.CustomBenefit.create).toHaveBeenCalledWith({
        data: {
          customMembershipId: 'custom1',
          title: mockBenefit.title,
          description: mockBenefit.description,
          termsAndConditions: undefined,
          termsUrl: undefined,
          redemptionMethod: mockBenefit.redemptionMethod,
          promoCode: undefined,
          url: undefined,
          validityType: mockBenefit.validityType,
          validityDuration: undefined,
          isFree: undefined,
          isActive: true,
        },
      });
    });

    it('should return 400 for missing fields', async () => {
      const request = new NextRequest(
        'http://localhost:3000/api/custom-memberships',
        {
          method: 'POST',
          body: JSON.stringify({
            customMembershipId: 'custom1',
            // missing benefit
          }),
        }
      );

      const response = await POST(request);
      const data = await response.json();

      expect(response.status).toBe(400);
      expect(data.message).toBe('missingFields');
    });

    it('should return 404 for non-existent custom membership', async () => {
      models.CustomMembership.first.mockResolvedValue(null);

      const request = new NextRequest(
        'http://localhost:3000/api/custom-memberships',
        {
          method: 'POST',
          body: JSON.stringify({
            customMembershipId: 'nonexistent',
            benefit: { title: 'Test' },
          }),
        }
      );

      const response = await POST(request);
      const data = await response.json();

      expect(response.status).toBe(404);
      expect(data.message).toBe('customMembershipNotFound');
    });
  });

  describe('PUT', () => {
    it('should update a custom membership', async () => {
      const mockCustomMembership = {
        id: 'custom1',
        userId: 'user1',
        name: 'Custom Brand',
      };

      const updatedMembership = {
        ...mockCustomMembership,
        name: 'Updated Custom Brand',
      };

      models.CustomMembership.first.mockResolvedValue(mockCustomMembership);
      models.CustomMembership.updateFirst.mockResolvedValue(updatedMembership);

      const request = new NextRequest(
        'http://localhost:3000/api/custom-memberships',
        {
          method: 'PUT',
          body: JSON.stringify({
            customMembershipId: 'custom1',
            updates: { name: 'Updated Custom Brand' },
          }),
        }
      );

      const response = await PUT(request);
      const data = await response.json();

      expect(response.status).toBe(200);
      expect(data.message).toBe('customMembershipUpdated');
      expect(data.membership).toEqual(updatedMembership);
    });

    it('should return 400 for missing customMembershipId', async () => {
      const request = new NextRequest(
        'http://localhost:3000/api/custom-memberships',
        {
          method: 'PUT',
          body: JSON.stringify({
            updates: { name: 'Updated Name' },
          }),
        }
      );

      const response = await PUT(request);
      const data = await response.json();

      expect(response.status).toBe(400);
      expect(data.message).toBe('customMembershipIdRequired');
    });

    it('should ignore ownership, id and relation fields', async () => {
      models.CustomMembership.first.mockResolvedValue({ id: 'custom1' });
      models.CustomMembership.updateFirst.mockResolvedValue({ id: 'custom1' });

      const response = await PUT(
        new NextRequest('http://localhost:3000/api/custom-memberships', {
          method: 'PUT',
          body: JSON.stringify({
            customMembershipId: 'custom1',
            updates: {
              name: 'New name',
              isActive: false,
              id: 'other-id',
              userId: 'victim',
              user: { connect: { id: 'victim' } },
              benefits: { deleteMany: {} },
              memberships: { create: { userId: 'victim' } },
            },
          }),
        })
      );

      expect(response.status).toBe(200);
      expect(models.CustomMembership.updateFirst).toHaveBeenCalledWith({
        where: { id: 'custom1' },
        data: { name: 'New name', isActive: false },
      });
    });

    it.each([
      ['only protected fields', { userId: 'victim' }],
      ['no updates', undefined],
      ['a wrongly typed field', { isActive: 'yes' }],
    ])('should return 400 and not write for %s', async (_case, updates) => {
      const response = await PUT(
        new NextRequest('http://localhost:3000/api/custom-memberships', {
          method: 'PUT',
          body: JSON.stringify({ customMembershipId: 'custom1', updates }),
        })
      );

      expect(response.status).toBe(400);
      expect(models.CustomMembership.updateFirst).not.toHaveBeenCalled();
    });
  });

  describe('DELETE', () => {
    it('should delete a custom membership', async () => {
      const mockCustomMembership = {
        id: 'custom1',
        userId: 'user1',
        name: 'Custom Brand',
      };

      models.CustomMembership.first.mockResolvedValue(mockCustomMembership);
      models.CustomMembership.deleteFirst.mockResolvedValue(
        mockCustomMembership
      );

      const request = new NextRequest(
        'http://localhost:3000/api/custom-memberships?id=custom1',
        {
          method: 'DELETE',
        }
      );

      const response = await DELETE(request);
      const data = await response.json();

      expect(response.status).toBe(200);
      expect(data.message).toBe('customMembershipDeleted');
      expect(models.CustomMembership.deleteFirst).toHaveBeenCalledWith({
        where: { id: 'custom1' },
      });
    });

    it('should return 400 for missing id parameter', async () => {
      const request = new NextRequest(
        'http://localhost:3000/api/custom-memberships',
        {
          method: 'DELETE',
        }
      );

      const response = await DELETE(request);
      const data = await response.json();

      expect(response.status).toBe(400);
      expect(data.message).toBe('customMembershipIdRequired');
    });
  });

  describe('Authentication', () => {
    it('should return 401 when not authenticated', async () => {
      (auth as jest.Mock).mockResolvedValue({ userId: null });

      const request = new NextRequest(
        'http://localhost:3000/api/custom-memberships',
        {
          method: 'POST',
          body: JSON.stringify({
            customMembershipId: 'custom1',
            benefit: { title: 'Test' },
          }),
        }
      );

      const response = await POST(request);
      const data = await response.json();

      expect(response.status).toBe(401);
      expect(data.error).toBe('Unauthorized');
    });
  });
});
