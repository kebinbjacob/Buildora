'use client';

import React, { useState, useEffect, useCallback } from 'react';
import { Card } from '@/components/Card';
import { Table } from '@/components/Table';
import { useAuth } from '@/lib/context/AuthContext';
import { supabase } from '@/lib/supabase/client';
import { validateBoqImportRows, computeLineAmounts, deriveBudgetFromBoq, BoqImportError } from '@/lib/services/boqService';
import { canViewRatesForRole } from '@/lib/services/costControlService';
import { formatINR } from '@/lib/utils/currency';
import styles from '../employees/page.module.css';

interface ProjectOption {
  id: string;
  name: string;
}

interface BoqVersion {
  id: string;
  version_no: number;
  title: string;
  status: string;
}

interface CostCodeOption {
  id: string;
  code: string;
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
  const canViewRates = canViewRatesForRole(user?.role);
  const [projects, setProjects] = useState<ProjectOption[]>([]);
  const [selectedProjectId, setSelectedProjectId] = useState('');
  const [versions, setVersions] = useState<BoqVersion[]>([]);
  const [selectedVersionId, setSelectedVersionId] = useState('');
  const [costCodes, setCostCodes] = useState<CostCodeOption[]>([]);
  const [items, setItems] = useState<BoqItemRow[]>([]);
  const [importErrors, setImportErrors] = useState<BoqImportError[]>([]);
  const [statusMsg, setStatusMsg] = useState('');

  // New BOQ Version
  const [newVersionTitle, setNewVersionTitle] = useState('');

  // New BOQ Item
  const [itemForm, setItemForm] = useState({
    item_code: '',
    description: '',
    unit: 'cum',
    quantity: '',
    unit_rate: '',
    gst_rate: '18',
    cost_code_id: '',
  });

  useEffect(() => {
    supabase.from('projects').select('id, name').then(({ data }) => {
      const list = (data || []) as ProjectOption[];
      setProjects(list);
      if (list.length > 0) setSelectedProjectId(list[0].id);
    });
    supabase.from('cost_codes').select('id, code, name').eq('is_active', true).then(({ data }) => {
      const list = (data || []) as CostCodeOption[];
      setCostCodes(list);
      if (list.length > 0) setItemForm((f) => ({ ...f, cost_code_id: list[0].id }));
    });
  }, []);

  const loadVersionsAndItems = useCallback(async (projectId: string, preferredVersionId?: string) => {
    if (!projectId) return;
    const { data: vData, error: vErr } = await supabase
      .from('boq_versions')
      .select('id, version_no, title, status')
      .eq('project_id', projectId)
      .order('version_no', { ascending: false });
    if (vErr) {
      setStatusMsg(`Error loading BOQ versions: ${vErr.message}`);
      setVersions([]);
      setSelectedVersionId('');
      setItems([]);
      return;
    }
    const vList = (vData || []) as BoqVersion[];
    setVersions(vList);
    const activeVer =
      (preferredVersionId && vList.some((v) => v.id === preferredVersionId)
        ? preferredVersionId
        : vList[0]?.id) || '';
    setSelectedVersionId(activeVer);
    if (!activeVer) {
      setItems([]);
    }
  }, []);

  useEffect(() => {
    if (selectedProjectId) loadVersionsAndItems(selectedProjectId);
  }, [selectedProjectId, loadVersionsAndItems]);

  useEffect(() => {
    if (!selectedProjectId || !selectedVersionId) return;
    supabase
      .from('boq_items')
      .select('id, item_code, description, unit, quantity, unit_rate, gst_rate, total_amount')
      .eq('project_id', selectedProjectId)
      .eq('boq_version_id', selectedVersionId)
      .then(({ data, error }) => {
        if (error) setStatusMsg(`Error loading BOQ items: ${error.message}`);
        setItems((data || []) as BoqItemRow[]);
      });
  }, [selectedProjectId, selectedVersionId]);

  const handleCreateVersion = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedProjectId || !newVersionTitle.trim()) return;
    const { data: authData } = await supabase.auth.getUser();
    const nextNo = versions.length > 0 ? Math.max(...versions.map((v) => v.version_no)) + 1 : 1;
    const { data: created, error } = await supabase
      .from('boq_versions')
      .insert({
        project_id: selectedProjectId,
        version_no: nextNo,
        title: newVersionTitle.trim(),
        status: 'draft',
        created_by: authData.user?.id || null,
      })
      .select('id')
      .single();
    if (error) {
      setStatusMsg(`Error creating BOQ version: ${error.message}`);
      return;
    }
    setNewVersionTitle('');
    setStatusMsg(`Created BOQ v${nextNo}.`);
    await loadVersionsAndItems(selectedProjectId, created?.id);
  };

  const handleAddItem = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedProjectId || !selectedVersionId || !itemForm.cost_code_id) {
      setStatusMsg('Select a project, BOQ version, and cost code first.');
      return;
    }
    const qty = Number(itemForm.quantity);
    const rate = Number(itemForm.unit_rate);
    const gst = Number(itemForm.gst_rate);
    const { gstAmount, totalAmount } = computeLineAmounts(qty, rate, gst);

    const { error } = await supabase.from('boq_items').insert({
      project_id: selectedProjectId,
      boq_version_id: selectedVersionId,
      cost_code_id: itemForm.cost_code_id,
      item_code: itemForm.item_code.trim(),
      description: itemForm.description.trim(),
      unit: itemForm.unit.trim(),
      quantity: qty,
      unit_rate: rate,
      gst_rate: gst,
      gst_amount: gstAmount,
      total_amount: totalAmount,
      currency: 'INR',
    });
    if (error) {
      setStatusMsg(`Error adding BOQ item: ${error.message}`);
      return;
    }
    setItemForm((f) => ({ ...f, item_code: '', description: '', quantity: '', unit_rate: '' }));
    setStatusMsg('BOQ item added.');
    await loadVersionsAndItems(selectedProjectId);
  };

  const handleCsvUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !selectedProjectId) return;
    const text = await file.text();
    const lines = text.split(/\r?\n/).filter(Boolean).slice(1);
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
    setStatusMsg(
      valid.length > 0
        ? `Validated ${valid.length} BOQ rows (${errors.length} errors).`
        : `Import failed: ${errors.length} validation errors.`
    );
  };

  const handleDeriveBudget = async () => {
    if (!selectedProjectId || !selectedVersionId) {
      setStatusMsg('No BOQ version selected.');
      return;
    }
    await deriveBudgetFromBoq(selectedProjectId, selectedVersionId);
    setStatusMsg('Budget baseline derived from selected BOQ version.');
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
      unit_rate: canViewRates ? formatINR(r.unit_rate) : '—',
      total_amount: canViewRates ? formatINR(r.total_amount ?? totalAmount) : '—',
    };
  });

  return (
    <div className={styles.container}>
      <header className={styles.header}>
        <div>
          <h1>BOQ Preparation</h1>
          <p className={styles.subtitle}>Create BOQ versions, add items in INR + GST, import CSV, and derive budget.</p>
        </div>
        <div style={{ display: 'flex', gap: '12px', alignItems: 'center', flexWrap: 'wrap' }}>
          <select
            className={styles.selectInput}
            value={selectedProjectId}
            onChange={(e) => setSelectedProjectId(e.target.value)}
          >
            {projects.map((p) => (
              <option key={p.id} value={p.id}>{p.name}</option>
            ))}
          </select>
          <select
            className={styles.selectInput}
            value={selectedVersionId}
            onChange={(e) => setSelectedVersionId(e.target.value)}
          >
            {versions.length === 0 && <option value="">No BOQ versions</option>}
            {versions.map((v) => (
              <option key={v.id} value={v.id}>v{v.version_no} - {v.title} ({v.status})</option>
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

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(320px, 1fr))', gap: '20px', marginBottom: '20px' }}>
        <Card title="1. New BOQ Version">
          <form onSubmit={handleCreateVersion} style={{ display: 'flex', gap: '8px', marginTop: '12px' }}>
            <input
              className={styles.searchInput}
              placeholder="e.g. Tender BOQ Rev 1"
              value={newVersionTitle}
              onChange={(e) => setNewVersionTitle(e.target.value)}
              required
            />
            <button type="submit" className={styles.primaryButton}>Create</button>
          </form>
        </Card>

        <Card title="2. Add BOQ Item (INR)">
          <form onSubmit={handleAddItem} style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: '12px', marginTop: '14px' }}>
            <input
              className={styles.searchInput}
              placeholder="Item Code"
              value={itemForm.item_code}
              onChange={(e) => setItemForm({ ...itemForm, item_code: e.target.value })}
              required
            />
            <input
              className={styles.searchInput}
              placeholder="Description"
              value={itemForm.description}
              onChange={(e) => setItemForm({ ...itemForm, description: e.target.value })}
              required
            />
            <input
              className={styles.searchInput}
              placeholder="Unit (cum/sqft/nos)"
              value={itemForm.unit}
              onChange={(e) => setItemForm({ ...itemForm, unit: e.target.value })}
              required
            />
            <select
              className={styles.selectInput}
              value={itemForm.cost_code_id}
              onChange={(e) => setItemForm({ ...itemForm, cost_code_id: e.target.value })}
              required
            >
              {costCodes.length === 0 && <option value="">No cost codes</option>}
              {costCodes.map((cc) => (
                <option key={cc.id} value={cc.id}>{cc.code} - {cc.name}</option>
              ))}
            </select>
            <input
              className={styles.searchInput}
              type="number"
              step="0.001"
              placeholder="Quantity"
              value={itemForm.quantity}
              onChange={(e) => setItemForm({ ...itemForm, quantity: e.target.value })}
              required
            />
            <input
              className={styles.searchInput}
              type="number"
              step="0.01"
              placeholder="Rate (INR)"
              value={itemForm.unit_rate}
              onChange={(e) => setItemForm({ ...itemForm, unit_rate: e.target.value })}
              required
            />
            <input
              className={styles.searchInput}
              type="number"
              step="0.01"
              placeholder="GST %"
              value={itemForm.gst_rate}
              onChange={(e) => setItemForm({ ...itemForm, gst_rate: e.target.value })}
              required
            />
            <button type="submit" className={styles.primaryButton}>+ Add Item</button>
          </form>
        </Card>
      </div>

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
