'use client';

import React, { useState, useEffect } from 'react';
import { Card } from '@/components/Card';
import { Table } from '@/components/Table';
import { useAuth } from '@/lib/context/AuthContext';
import { supabase } from '@/lib/supabase/client';
import { getCostVsBudgetReport, canViewRatesForRole } from '@/lib/services/costControlService';
import { formatINR } from '@/lib/utils/currency';
import styles from '../employees/page.module.css';

interface ProjectOption {
  id: string;
  name: string;
}

export default function CostControlPage() {
  const { user } = useAuth();
  const canViewRates = canViewRatesForRole(user?.role);
  const [projects, setProjects] = useState<ProjectOption[]>([]);
  const [selectedProjectId, setSelectedProjectId] = useState('');
  const [rows, setRows] = useState<Record<string, unknown>[]>([]);

  useEffect(() => {
    supabase.from('projects').select('id, name').then(({ data }) => {
      const list = (data || []) as ProjectOption[];
      setProjects(list);
      if (list.length > 0) setSelectedProjectId(list[0].id);
    });
  }, []);

  useEffect(() => {
    if (!selectedProjectId) return;
    getCostVsBudgetReport(selectedProjectId, canViewRates)
      .then(setRows)
      .catch(() => setRows([]));
  }, [selectedProjectId, canViewRates]);

  const cols = [
    { header: 'Cost Code', accessor: 'cost_code' },
    { header: 'Description', accessor: 'cost_code_name' },
    { header: 'Budget (INR)', accessor: 'budget_amount' },
    { header: 'Committed (INR)', accessor: 'committed_amount' },
    { header: 'Actual (INR)', accessor: 'actual_amount' },
    { header: 'Variance (INR)', accessor: 'variance_amount' },
  ];

  const displayRows = rows.map((r) => ({
    ...r,
    budget_amount: formatINR(r.budget_amount as number | null),
    committed_amount: formatINR(r.committed_amount as number | null),
    actual_amount: formatINR(r.actual_amount as number | null),
    variance_amount: formatINR(r.variance_amount as number | null),
  }));

  return (
    <div className={styles.container}>
      <header className={styles.header}>
        <div>
          <h1>Cost vs Budget</h1>
          <p className={styles.subtitle}>Budget, committed POs, and actuals per 3-level cost code (INR).</p>
        </div>
        <select
          className={styles.selectInput}
          value={selectedProjectId}
          onChange={(e) => setSelectedProjectId(e.target.value)}
        >
          {projects.map((p) => (
            <option key={p.id} value={p.id}>{p.name}</option>
          ))}
        </select>
      </header>

      <Card title="Cost Control Summary">
        <Table columns={cols} data={displayRows} />
      </Card>
    </div>
  );
}
