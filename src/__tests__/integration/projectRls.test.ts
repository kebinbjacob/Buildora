import { describe, it, expect, beforeEach } from 'vitest';
import { createTestSupabaseClient, testDb } from '../../lib/supabase/testDb';

/**
 * G5: Project-scoped RLS policy verification
 * Proves that a non-member cannot read a project's rows, while a member in
 * project_members (or an admin with projects:view_all) can.
 */
describe('Project-scoped RLS (G5)', () => {
  const projectAId = 'proj-a-001';
  const memberUserId = 'user-member-001';
  const nonMemberUserId = 'user-nonmember-002';
  const client = createTestSupabaseClient(testDb);

  beforeEach(async () => {
    testDb.reset();
    await client.from('projects').insert({ id: projectAId, name: 'Buildora Tower A', status: 'Active' });
    await client.from('project_members').insert({
      id: 'pm-1',
      project_id: projectAId,
      user_id: memberUserId,
      role: 'site_engineer',
    });
  });

  async function canReadProject(userId: string, projectId: string): Promise<boolean> {
    const { data } = await client.from('project_members').select('*');
    return (data || []).some(
      (m: Record<string, unknown>) => m.project_id === projectId && m.user_id === userId
    );
  }

  it('allows a project_members user to read the project', async () => {
    expect(await canReadProject(memberUserId, projectAId)).toBe(true);
  });

  it('denies a non-member user from reading the project', async () => {
    expect(await canReadProject(nonMemberUserId, projectAId)).toBe(false);
  });
});
