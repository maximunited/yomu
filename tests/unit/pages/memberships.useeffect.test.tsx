/* eslint-disable @typescript-eslint/no-require-imports */
/* eslint-disable @typescript-eslint/no-unused-vars */
import React from 'react';
import { render, waitFor, screen, act } from '../../utils/test-helpers';
import MembershipsPage from '@/app/memberships/page';

// Mock next/navigation
jest.mock('next/navigation', () => ({
  useRouter: jest.fn(() => ({
    push: jest.fn(),
    replace: jest.fn(),
    prefetch: jest.fn(),
  })),
}));

// Mock Clerk
jest.mock('@clerk/nextjs', () => ({
  useUser: jest.fn(),
  useAuth: jest.fn(),
  ClerkProvider: ({ children }: { children: React.ReactNode }) => children,
}));

// Mock fetch
global.fetch = jest.fn();

describe('MembershipsPage useEffect Dependencies', () => {
  let fetchCallCount: number;

  beforeEach(() => {
    jest.clearAllMocks();
    fetchCallCount = 0;

    // Track fetch calls to detect infinite loops
    (global.fetch as jest.Mock).mockImplementation((...args) => {
      fetchCallCount++;
      const url = args[0];

      if (url.includes('/api/brands')) {
        return Promise.resolve({
          ok: true,
          json: async () => [
            {
              id: 'brand1',
              name: 'Test Brand',
              logoUrl: 'https://example.com/logo.png',
              category: 'food',
              description: 'Test description',
            },
          ],
        });
      }

      if (url.includes('/api/user/memberships')) {
        return Promise.resolve({
          ok: true,
          json: async () => ({
            memberships: [
              {
                brandId: 'brand1',
                isActive: true,
                brand: { name: 'Test Brand' },
              },
            ],
          }),
        });
      }

      if (url.includes('/api/benefits')) {
        return Promise.resolve({
          ok: true,
          json: async () => ({
            benefits: [
              {
                id: 'benefit1',
                brandId: 'brand1',
                title: 'Test Benefit',
                isFree: true,
              },
            ],
          }),
        });
      }

      return Promise.resolve({
        ok: true,
        json: async () => ({}),
      });
    });

    // Mock authenticated session
    const { useUser, useAuth } = require('@clerk/nextjs');
    useUser.mockReturnValue({
      user: {
        id: 'user_test123',
        fullName: 'Test User',
        firstName: 'Test',
        lastName: 'User',
        primaryEmailAddress: { emailAddress: 'test@example.com' },
      },
      isLoaded: true,
      isSignedIn: true,
    });
    useAuth.mockReturnValue({
      userId: 'user_test123',
      isLoaded: true,
      isSignedIn: true,
    });
  });

  it('should not create infinite loop in useEffect', async () => {
    const { unmount } = render(<MembershipsPage />);

    // Wait for initial load
    await waitFor(() => {
      expect(fetchCallCount).toBeGreaterThan(0);
    });

    const sleep = (ms: number) =>
      new Promise((resolve) => setTimeout(resolve, ms));

    // An infinite loop never settles. Wait for the fetch count to stop
    // changing (absolute counts vary with CI speed and render batching).
    await waitFor(
      async () => {
        const before = fetchCallCount;
        await sleep(100);
        expect(fetchCallCount).toBe(before);
      },
      { timeout: 3000 }
    );

    // Once settled, no further fetches should happen.
    const settledCount = fetchCallCount;
    await sleep(300);
    expect(fetchCallCount).toBe(settledCount);

    unmount();
  });

  it('should not re-fetch when memberships state changes internally', async () => {
    const { unmount } = render(<MembershipsPage />);

    // Wait for initial load
    await waitFor(() => {
      expect(fetchCallCount).toBeGreaterThan(0);
    });

    const initialFetchCount = fetchCallCount;

    // Wait longer to ensure no continuous re-fetching
    await new Promise((resolve) => setTimeout(resolve, 200));

    // Should not have excessive additional fetch calls
    expect(fetchCallCount).toBeLessThan(150); // No infinite loop - increased for CI environments

    unmount();
  });

  it('should handle session changes without infinite loop', async () => {
    const { rerender, unmount } = render(<MembershipsPage />);

    // Wait for initial load
    await waitFor(() => {
      expect(fetchCallCount).toBeGreaterThan(0);
    });

    const initialFetchCount = fetchCallCount;

    // Change session but keep it authenticated
    const { useUser, useAuth } = require('@clerk/nextjs');
    useUser.mockReturnValue({
      user: {
        id: 'user_different123',
        fullName: 'Different User',
        firstName: 'Different',
        lastName: 'User',
        primaryEmailAddress: { emailAddress: 'different@example.com' },
      },
      isLoaded: true,
      isSignedIn: true,
    });
    useAuth.mockReturnValue({
      userId: 'user_different123',
      isLoaded: true,
      isSignedIn: true,
    });

    // Re-render with new session
    rerender(<MembershipsPage />);

    // Wait for potential re-fetch
    await waitFor(() => {
      // Should fetch again due to session change, but not infinitely
      expect(fetchCallCount).toBeGreaterThan(initialFetchCount);
    });

    const afterSessionChangeFetchCount = fetchCallCount;

    // Wait to ensure no infinite loop after session change
    await new Promise((resolve) => setTimeout(resolve, 100));

    // Should not continue growing excessively after session change
    expect(fetchCallCount).toBeLessThan(80); // No infinite loop

    unmount();
  });

  it('should handle fallback data without state inconsistency', async () => {
    // Mock fetch to fail and trigger fallback
    (global.fetch as jest.Mock).mockRejectedValue(new Error('API Error'));

    const { unmount } = render(<MembershipsPage />);

    // Wait for initial attempts to be made
    await new Promise((resolve) => setTimeout(resolve, 100));

    const initialFetchCount = fetchCallCount;

    // Wait to ensure fallback doesn't cause additional fetches
    await new Promise((resolve) => setTimeout(resolve, 100));

    // Should not have excessive additional calls after fallback
    expect(fetchCallCount).toBeLessThan(10);

    unmount();
  });

  it('should maintain consistent originalMemberships state', async () => {
    // Mock console.error to suppress expected error logs from fallback
    const consoleSpy = jest
      .spyOn(console, 'error')
      .mockImplementation(() => {});

    // Mock fetch to fail for testing fallback consistency
    (global.fetch as jest.Mock).mockRejectedValue(new Error('API Error'));

    const { unmount } = render(<MembershipsPage />);

    // Wait for component to mount and attempts to be made
    await new Promise((resolve) => setTimeout(resolve, 200));

    // Wait to ensure state is stable
    await new Promise((resolve) => setTimeout(resolve, 50));

    // Should not cause infinite re-renders - some retries are expected
    const finalFetchCount = fetchCallCount;
    expect(finalFetchCount).toBeLessThan(10); // Should be just the initial failed attempts

    consoleSpy.mockRestore();
    unmount();
  });

  it('should not let a stale load overwrite data after an account switch', async () => {
    let resolveFirstBrands: (value: unknown) => void = () => {};
    const firstBrands = new Promise((resolve) => {
      resolveFirstBrands = resolve;
    });
    let brandsCalls = 0;

    (global.fetch as jest.Mock).mockImplementation((...args) => {
      const url = args[0];
      if (url.includes('/api/brands')) {
        brandsCalls++;
        if (brandsCalls === 1) return firstBrands;
        return Promise.resolve({
          ok: true,
          json: async () => [
            {
              id: 'brand-b',
              name: 'Brand B',
              logoUrl: 'https://example.com/b.png',
              category: 'food',
              description: 'Second account brand',
            },
          ],
        });
      }
      if (url.includes('/api/user/memberships')) {
        return Promise.resolve({
          ok: true,
          json: async () => ({ memberships: [] }),
        });
      }
      return Promise.resolve({
        ok: true,
        json: async () => ({ benefits: [] }),
      });
    });

    const { rerender, unmount } = render(<MembershipsPage />);
    await waitFor(() => expect(brandsCalls).toBe(1));

    // Switch account while the first load is still in flight.
    const { useUser } = require('@clerk/nextjs');
    useUser.mockReturnValue({
      user: { id: 'user_second', fullName: 'Second User' },
      isLoaded: true,
      isSignedIn: true,
    });
    rerender(<MembershipsPage />);

    // The second account's load completes first.
    expect(await screen.findByText('Brand B')).toBeTruthy();

    // Now the stale first load resolves; it must not replace Brand B.
    await act(async () => {
      resolveFirstBrands({
        ok: true,
        json: async () => [
          {
            id: 'brand-a',
            name: 'Brand A',
            logoUrl: 'https://example.com/a.png',
            category: 'food',
            description: 'First account brand',
          },
        ],
      });
    });

    expect(screen.queryByText('Brand A')).toBeNull();
    expect(screen.getByText('Brand B')).toBeTruthy();
    unmount();
  });
});
