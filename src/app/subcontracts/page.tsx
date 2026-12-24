'use client';

import React, { useState, useEffect } from 'react';
import { Card } from '@/components/Card';
import { Table } from '@/components/Table';
import { useAuth } from '@/lib/context/AuthContext';
import { supabase } from '@/lib/supabase/client';
import { computePaymentCertificate } from '@/lib/services/phase2Service';
import { canViewRatesForRole } from '@/lib/services/costControlService';
import { formatINR } from '@/lib/utils/currency';
import styles from '../employees/page.module.css';

export default function SubcontractsPage() {
  const { user } = useAuth();
  const canViewRates = canViewRatesForRole(user?.role);
  const [projects, setProjects] = useState<Array<{ id: string; name: string }>>([]);
  const [projectId, setProjectId] = useState('');
  const [subcontracts, setSubcontracts] = useState<Array<Record<string, unknown>>>([]);
  const [ipcPreview, setIpcPreview] = useState({ gross: '100000', retention: '5', gst: '18' });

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
      .from('subcontracts')
      .select('contract_number, title, contract_value, retention_pct, status')
      .eq('project_id', projectId)
      .then(({ data }) => setSubcontracts((data || []) as Array<Record<string, unknown>>));
  }, [projectId]);

  const calc = computePaymentCertificate(
    Number(ipcPreview.gross || 0),
    Number(ipcPreview.retention || 0),
    Number(ipcPreview.gst || 0)
  );

  const cols = [
    { header: 'Contract #', accessor: 'contract_number' },
    { header: 'Title', accessor: 'title' },
    { header: 'Value (INR)', accessor: 'contract_value' },
    { header: 'Retention %', accessor: 'retention_pct' },
    { header: 'Status', accessor: 'status' },
  ];

  const rows = subcontracts.map((s) => ({
    ...s,
    contract_value: canViewRates ? formatINR(Number(s.contract_value || 0)) : '—',
  }));

  return (
    <div className={styles.container}>
      <header className={styles.header}>
        <div>
          <h1>Subcontracts &amp; IPC</h1>
          <p className={styles.subtitle}>Subcontractor agreements, measurement sheets, and payment certificates (INR).</p>
        </div>
        <select className={styles.selectInput} value={projectId} onChange={(e) => setProjectId(e.target.value)}>
          {projects.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
        </select>
      </header>

      <Card title="IPC Calculator (INR + Retention + GST)">
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: '12px', marginTop: '12px' }}>
          <input className={styles.searchInput} type="number" placeholder="Gross Amount (INR)" value={ipcPreview.gross} onChange={(e) => setIpcPreview({ ...ipcPreview, gross: e.target.value })} />
          <input className={styles.searchInput} type="number" placeholder="Retention %" value={ipcPreview.retention} onChange={(e) => setIpcPreview({ ...ipcPreview, retention: e.target.value })} />
          <input className={styles.searchInput} type="number" placeholder="GST %" value={ipcPreview.gst} onChange={(e) => setIpcPreview({ ...ipcPreview, gst: e.target.value })} />
        </div>
        <p style={{ marginTop: '12px', color: 'var(--text-secondary)' }}>
          Retention: <strong>{formatINR(calc.retentionAmount)}</strong> | GST: <strong>{formatINR(calc.gstAmount)}</strong> | Net Payable: <strong>{formatINR(calc.netPayable)}</strong>
        </p>
      </Card>

      <div style={{ marginTop: '16px' }}>
        <Card title="Subcontracts">
          <Table columns={cols} data={rows} />
        </Card>
      </div>
    </div>
  );
}
