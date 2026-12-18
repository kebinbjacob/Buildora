'use client';

import React, { useState, useEffect } from 'react';
import { Card } from '@/components/Card';
import { Table } from '@/components/Table';
import { useAuth } from '@/lib/context/AuthContext';
import { supabase } from '@/lib/supabase/client';
import { validateBoqImportRows, computeLineAmounts, deriveBudgetFromBoq, BoqImportError } from '@/lib/services/boqService';
import styles from '../employees/page.module.css';

interface ProjectOption {
  id: string;
  name: string;
}

interface BoqItemRow {
  id: string;
  item_code: string;
  description: string;
  unit: string;
  quantity: number;
  unit_rate: number | null;
  gst_rate: number;
  total_amount: number | null;
}

export default function BoqPage() {
  const { user } = useAuth();
  const canViewRates = user?.role !== 'Site Engineer';
  const [projects, setProjects] = useState<ProjectOption[]>([]);
  const [selectedProjectId, setSelectedProjectId] = useState('');
  const [items, setItems] = useState<BoqItemRow[]>([]);
  const [importErrors, setImportErrors] = useState<BoqImportError[]>([]);
  const [statusMsg, setStatusMsg] = useState('');

  useEffect(() => {
    supabase.from('projects').select('id, name').then(({ data }) => {
      const list = (data || []) as ProjectOption[];
      setProjects(list);
      if (list.length > 0) setSelectedProjectId(list[0].id);
    });
  }, []);

  useEffect(() => {
    if (!selectedProjectId) return;
    supabase
      .from('boq_items')
      .select('id, item_code, description, unit, quantity, unit_rate, gst_rate, total_amount')
      .eq('project_id', selectedProjectId)
      .then(({ data }) => setItems((data || []) as BoqItemRow[]));
  }, [selectedProjectId]);

  const handleCsvUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !selectedProjectId) return;
    const text = await file.text();
    const lines = text.split(/\r?\n/).filter(Boolean).slice(1); // skip header
    const parsed = lines.map((line) => {
      const [item_code, description, unit, qty, rate, gst, cost_code] = line.split(',');
      return {
        item_code,
        description,
        unit,
        quantity: Number(qty),
        unit_rate: Number(rate),
        gst_rate: Number(gst),
        cost_code,
      };
    });
    const { valid, errors } = validateBoqImportRows(parsed);
    setImportErrors(errors);
    if (valid.length > 0) {
      setStatusMsg(`Validated ${valid.length} BOQ rows (${errors.length} errors).`);
    } else {
      setStatusMsg(`Import failed: ${errors.length} validation errors.`);
    }
  };

  const handleDeriveBudget = async () => {
    if (!selectedProjectId) return;
    const { data: versions } = await supabase
      .from('boq_versions')
      .select('id')
      .eq('project_id', selectedProjectId)
      .order('version_no', { ascending: false })
      .limit(1);
    if (!versions || versions.length === 0) {
      setStatusMsg('No BOQ version found for this project.');
      return;
    }
    await deriveBudgetFromBoq(selectedProjectId, versions[0].id);
    setStatusMsg('Budget baseline derived from latest BOQ version.');
  };

  const cols = [
    { header: 'Item Code', accessor: 'item_code' },
    { header: 'Description', accessor: 'description' },
    { header: 'Unit', accessor: 'unit' },
    { header: 'Qty', accessor: 'quantity' },
    ...(canViewRates
      ? [
          { header: 'Rate (INR)', accessor: 'unit_rate' },
          { header: 'GST %', accessor: 'gst_rate' },
          { header: 'Total (INR)', accessor: 'total_amount' },
        ]
      : []),
  ];

  const displayData = items.map((r) => {
    const { totalAmount } = computeLineAmounts(r.quantity, r.unit_rate || 0, r.gst_rate || 0);
    return {
      ...r,
      unit_rate: canViewRates ? r.unit_rate : null,
      total_amount: canViewRates ? (r.total_amount ?? totalAmount) : null,
    };
  });

  return (
    <div className={styles.container}>
      <header className={styles.header}>
        <div>
          <h1>Bill of Quantities (BOQ)</h1>
          <p className={styles.subtitle}>Versioned BOQ, CSV import validation, and budget baseline (INR).</p>
        </div>
        <div style={{ display: 'flex', gap: '12px', alignItems: 'center' }}>
          <select
            className={styles.selectInput}
            value={selectedProjectId}
            onChange={(e) => setSelectedProjectId(e.target.value)}
          >
            {projects.map((p) => (
              <option key={p.id} value={p.id}>{p.name}</option>
            ))}
          </select>
          <label className={styles.primaryButton} style={{ cursor: 'pointer' }}>
            Import CSV
            <input type="file" accept=".csv" onChange={handleCsvUpload} style={{ display: 'none' }} />
          </label>
          <button className={styles.primaryButton} onClick={handleDeriveBudget}>
            Derive Budget
          </button>
        </div>
      </header>

      {statusMsg && <p style={{ marginBottom: '12px', color: 'var(--text-secondary)' }}>{statusMsg}</p>}

      {importErrors.length > 0 && (
        <Card title={`Import Validation Errors (${importErrors.length})`}>
          <ul style={{ paddingLeft: '20px', color: '#f87171' }}>
            {importErrors.map((err, i) => (
              <li key={i}>Row {err.row} ({err.field}): {err.message}</li>
            ))}
          </ul>
        </Card>
      )}

      <Card title="BOQ Items">
        <Table columns={cols} data={displayData} />
      </Card>
    </div>
  );
}
