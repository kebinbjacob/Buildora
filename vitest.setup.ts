import '@testing-library/jest-dom';
import { vi } from 'vitest';
import { createTestSupabaseClient, testDb } from './src/lib/supabase/testDb';

// Configure global jest alias for Vitest test execution compatibility
(globalThis as any).jest = vi;

// Set process.env defaults for test execution
process.env.NEXT_PUBLIC_SUPABASE_URL =
  process.env.NEXT_PUBLIC_SUPABASE_URL || 'https://ekgerzqnndvlvncpeyub.supabase.co';
process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY =
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.mock-key';
(process.env as any).NODE_ENV = 'test';

// Reset local integration database before each test
beforeEach(() => {
  testDb.reset();
});

// Configure global mock/spy for @/lib/supabase/client to use local database infrastructure
vi.mock('@/lib/supabase/client', () => {
  const testClient = createTestSupabaseClient(testDb);

  const fromSpy = vi.fn((table: string) => testClient.from(table));

  return {
    supabase: {
      from: fromSpy,
      auth: testClient.auth,
      db: testDb,
    },
  };
});

// Default mock for AuthContext so page tests render without wrapping in AuthProvider
vi.mock('@/lib/context/AuthContext', () => ({
  useAuth: () => ({
    user: { id: 'test-user-id', email: 'admin@buildora.test' },
    appUser: { id: 'test-app-user-id', email: 'admin@buildora.test', role: 'SUPER_ADMIN', status: 'Active' },
    employee: { id: 'test-emp-id', name: 'Test Admin', email: 'admin@buildora.test', role: 'Admin' },
    role: 'SUPER_ADMIN',
    permissions: [],
    loading: false,
    hasPermission: () => true,
    signOut: vi.fn(),
    refreshAuth: vi.fn(),
  }),
  AuthProvider: ({ children }: { children: React.ReactNode }) => children,
}));
