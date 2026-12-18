'use client';

import React, { useState, useEffect } from 'react';
import { Card } from '@/components/Card';
import { Table } from '@/components/Table';
import { supabase } from '@/lib/supabase/client';
import { formatINR } from '@/lib/utils/currency';
import styles from '../employees/page.module.css';

export default function BillingPage() {
  const [projects, setProjects] = useState<Array<{ id: string; name: string }>>([]);
  const [projectId, setProjectId] = useState('');
  const [aging, setAging] = useState<Array<Record<string, unknown>>>([]);

  useEffect(() => {
    supabase.from('projects').select('id, name').then(({ data }) => {
      const list = (data || []) as Array<{ id: string; name: string }>;
      setProjects(list);
      if (list.length > 0) setProjectId(list[0].id);
    });
  }, []);

  useEffect(() => {
    if (!projectId) return;
    supabase
      .from('v_receivables_aging')
      .select('invoice_number, net_receivable, received_amount, balance_due, due_date, days_overdue')
      .eq('project_id', projectId)
      .then(({ data }) => setAging((data || []) as Array<Record<string, unknown>>));
  }, [projectId]);

  const cols = [
    { header: 'Invoice #', accessor: 'invoice_number' },
    { header: 'Net Receivable', accessor: 'net_receivable' },
    { header: 'Received', accessor: 'received_amount' },
    { header: 'Balance Due', accessor: 'balance_due' },
    { header: 'Due Date', accessor: 'due_date' },
    { header: 'Days Overdue', accessor: 'days_overdue' },
  ];

  const rows = aging.map((r) => ({
    ...r,
    net_receivable: formatINR(Number(r.net_receivable || 0)),
    received_amount: formatINR(Number(r.received_amount || 0)),
    balance_due: formatINR(Number(r.balance_due || 0)),
  }));

  return (
    <div className={styles.container}>
      <header className={styles.header}>
        <div>
          <h1>Client Billing &amp; Receivables</h1>
          <p className={styles.subtitle}>RA/Milestone invoices, retention receivable, and aging (INR).</p>
        </div>
        <select className={styles.selectInput} value={projectId} onChange={(e) => setProjectId(e.target.value)}>
          {projects.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
        </select>
      </header>

      <Card title="Receivables Aging">
        <Table columns={cols} data={rows} />
      </Card>
    </div>
  );
}
