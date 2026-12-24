'use client';

import { useState, useEffect } from 'react';
import Link from 'next/link';
import { Card } from '@/components/Card';
import { Table } from '@/components/Table';
import { PageHeader } from '@/components/ui/PageHeader';
import { supabase } from '@/lib/supabase/client';
import { getRolePermissions } from '@/lib/services/hierarchyService';
import styles from '../../employees/page.module.css';

interface RoleSummary {
  role: string;
  modules: string;
  users: number;
}

export default function Roles() {
  const [rows, setRows] = useState<RoleSummary[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    async function load() {
      try {
        const [rolesRes, usersRes, perms] = await Promise.all([
          supabase.from('roles').select('name'),
          supabase.from('app_users').select('role'),
          getRolePermissions(),
        ]);

        const roleNames = Array.from(
          new Set([
            ...(rolesRes.data || []).map((r: { name: string }) => r.name),
            ...perms.map((p) => p.role_name),
          ])
        );

        const userCounts = new Map<string, number>();
        for (const u of usersRes.data || []) {
          const r = (u as { role?: string }).role || '';
          userCounts.set(r, (userCounts.get(r) || 0) + 1);
        }

        const summary: RoleSummary[] = roleNames.map((name) => {
          const readable = perms.filter((p) => p.role_name === name && p.can_read).map((p) => p.menu_key);
          return {
            role: name,
            modules: readable.length > 0 ? readable.join(', ') : 'Configured in Hierarchy',
            users: userCounts.get(name) || 0,
          };
        });

        setRows(summary);
      } catch (err) {
        console.warn('Warning loading roles:', err);
      } finally {
        setLoading(false);
      }
    }
    load();
  }, []);

  const cols = [
    { header: 'Role Name', accessor: 'role' },
    { header: 'Accessible Modules', accessor: 'modules' },
    { header: 'Active Users', accessor: 'users' },
  ];

  return (
    <div className={styles.container}>
      <PageHeader
        eyebrow="Settings"
        title="User Roles"
        subtitle="Live roles mapped to role_permissions (managed in Hierarchy Mgmt)."
        actions={
          <Link href="/settings/hierarchy" className={styles.primaryButton}>
            Manage Permissions
          </Link>
        }
      />
      <Card>
        {loading ? (
          <p style={{ color: 'var(--text-secondary)', padding: '16px 0' }}>Loading roles...</p>
        ) : (
          <Table columns={cols} data={rows} />
        )}
      </Card>
    </div>
  );
}
