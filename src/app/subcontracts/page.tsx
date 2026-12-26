'use client';

import React, { useState, useEffect, useCallback } from 'react';
import { FileSignature, ReceiptIndianRupee, GitPullRequest, ShieldCheck, Plus } from 'lucide-react';
import { Card } from '@/components/Card';
import { PageHeader } from '@/components/ui/PageHeader';
import { KpiCard } from '@/components/ui/KpiCard';
import { StatusBadge } from '@/components/ui/StatusBadge';
import { useAuth } from '@/lib/context/AuthContext';
import { supabase } from '@/lib/supabase/client';
import { canViewRatesForRole } from '@/lib/services/costControlService';
import { computeIndianTax, getRequiredApproversLocal } from '@/lib/services/taxAndApprovalService';
import { formatINR } from '@/lib/utils/currency';
import styles from '../billing/page.module.css';

interface OptionItem {
  id: string;
  name: string;
}

interface SubcontractRow {
  id: string;
  contract_number: string;
  title: string;
  contractor_id: string | null;
  contract_value: number;
  retention_pct: number;
  status: string;
}

interface IpcRow {
  id: string;
  subcontract_id: string;
  cert_number: string;
  gross_amount: number;
  retention_amount: number;
  gst_rate: number;
  gst_amount: number;
  tds_rate: number;
  tds_amount: number;
  net_payable: number;
  status: string;
}

interface VariationRow {
  id: string;
  subcontract_id: string | null;
  variation_number: string;
  description: string;
  amount: number;
  status: string;
}

export default function SubcontractsPage() {
  const { user } = useAuth();
  const canViewRates = canViewRatesForRole(user?.role);

  const [projects, setProjects] = useState<OptionItem[]>([]);
  const [contractors, setContractors] = useState<OptionItem[]>([]);
  const [projectId, setProjectId] = useState('');
  const [subcontracts, setSubcontracts] = useState<SubcontractRow[]>([]);
  const [ipcs, setIpcs] = useState<IpcRow[]>([]);
  const [variations, setVariations] = useState<VariationRow[]>([]);
  const [statusMsg, setStatusMsg] = useState<{ text: string; tone: 'info' | 'success' | 'error' } | null>(null);

  const [scForm, setScForm] = useState({
    contract_number: `SC-${new Date().getFullYear()}-001`,
    title: '',
    contractor_id: '',
    contract_value: '',
    retention_pct: '5',
  });

  const [ipcForm, setIpcForm] = useState({
    subcontract_id: '',
    cert_number: `IPC-${new Date().getFullYear()}-001`,
    gross_amount: '',
    retention_pct: '5',
    gst_rate: '18',
    is_interstate: false,
    tds_rate: '2',
  });

  const [varForm, setVarForm] = useState({
    subcontract_id: '',
    variation_number: `VO-${new Date().getFullYear()}-001`,
    description: '',
    amount: '',
  });

  useEffect(() => {
    supabase.from('projects').select('id, name').then(({ data }) => {
      const list = (data || []) as OptionItem[];
      setProjects(list);
      if (list.length > 0) setProjectId(list[0].id);
    });
    supabase.from('contractors').select('id, name').then(({ data }) => {
      const list = (data || []) as OptionItem[];
      setContractors(list);
      if (list.length > 0) setScForm((f) => ({ ...f, contractor_id: list[0].id }));
    });
  }, []);

  const loadData = useCallback(async (pid: string) => {
    if (!pid) return;
    const [scRes, ipcRes, varRes] = await Promise.allSettled([
      supabase
        .from('subcontracts')
        .select('id, contract_number, title, contractor_id, contract_value, retention_pct, status')
        .eq('project_id', pid)
        .order('created_at', { ascending: false }),
      supabase
        .from('payment_certificates')
        .select('id, subcontract_id, cert_number, gross_amount, retention_amount, gst_rate, gst_amount, tds_rate, tds_amount, net_payable, status')
        .eq('project_id', pid)
        .order('created_at', { ascending: false }),
      supabase
        .from('variations')
        .select('id, subcontract_id, variation_number, description, amount, status')
        .eq('project_id', pid)
        .order('created_at', { ascending: false }),
    ]);

    if (scRes.status === 'fulfilled' && scRes.value.data) {
      const scList = scRes.value.data as SubcontractRow[];
      setSubcontracts(scList);
      if (scList.length > 0) {
        setIpcForm((f) => ({ ...f, subcontract_id: f.subcontract_id || scList[0].id }));
        setVarForm((f) => ({ ...f, subcontract_id: f.subcontract_id || scList[0].id }));
      }
    }
    if (ipcRes.status === 'fulfilled' && ipcRes.value.data) {
      setIpcs(ipcRes.value.data as IpcRow[]);
    }
    if (varRes.status === 'fulfilled' && varRes.value.data) {
      setVariations(varRes.value.data as VariationRow[]);
    }
  }, []);

  useEffect(() => {
    if (projectId) loadData(projectId);
  }, [projectId, loadData]);

  const ipcGross = Number(ipcForm.gross_amount || 0);
  const ipcRetention = Math.round(ipcGross * (Number(ipcForm.retention_pct || 0) / 100) * 100) / 100;
  const ipcTax = computeIndianTax({
    taxableAmount: Math.max(0, ipcGross - ipcRetention),
    gstRate: Number(ipcForm.gst_rate || 0),
    isInterstate: ipcForm.is_interstate,
    tdsRate: Number(ipcForm.tds_rate || 0),
  });
  const ipcApprovers = getRequiredApproversLocal('PAYMENT', ipcTax.netPayable);
  const varApprovers = getRequiredApproversLocal('VARIATION', Number(varForm.amount || 0));

  const handleCreateSubcontract = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!projectId) return;
    setStatusMsg(null);
    const { data: authData } = await supabase.auth.getUser();
    const { error } = await supabase.from('subcontracts').insert({
      project_id: projectId,
      contractor_id: scForm.contractor_id || null,
      contract_number: scForm.contract_number.trim(),
      title: scForm.title.trim(),
      contract_value: Number(scForm.contract_value || 0),
      retention_pct: Number(scForm.retention_pct || 5),
      currency: 'INR',
      status: 'draft',
      created_by: authData.user?.id || null,
    });
    if (error) {
      setStatusMsg({ text: `Subcontract error: ${error.message}`, tone: 'error' });
      return;
    }
    const nextNum = `SC-${new Date().getFullYear()}-${String(subcontracts.length + 2).padStart(3, '0')}`;
    setScForm((f) => ({ ...f, contract_number: nextNum, title: '', contract_value: '' }));
    setStatusMsg({ text: `Subcontract ${scForm.contract_number} created as Draft.`, tone: 'success' });
    await loadData(projectId);
  };

  const handleCreateIpc = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!projectId || !ipcForm.subcontract_id) {
      setStatusMsg({ text: 'Create or select a subcontract first.', tone: 'error' });
      return;
    }
    setStatusMsg(null);
    const { data: authData } = await supabase.auth.getUser();
    const { error } = await supabase.from('payment_certificates').insert({
      project_id: projectId,
      subcontract_id: ipcForm.subcontract_id,
      cert_number: ipcForm.cert_number.trim(),
      gross_amount: ipcGross,
      retention_amount: ipcRetention,
      gst_rate: Number(ipcForm.gst_rate || 0),
      gst_amount: ipcTax.totalGst,
      is_interstate: ipcForm.is_interstate,
      cgst_rate: ipcTax.cgstRate,
      cgst_amount: ipcTax.cgstAmount,
      sgst_rate: ipcTax.sgstRate,
      sgst_amount: ipcTax.sgstAmount,
      igst_rate: ipcTax.igstRate,
      igst_amount: ipcTax.igstAmount,
      tds_rate: ipcTax.tdsRate,
      tds_amount: ipcTax.tdsAmount,
      net_payable: ipcTax.netPayable,
      currency: 'INR',
      status: 'draft',
      created_by: authData.user?.id || null,
    });
    if (error) {
      setStatusMsg({ text: `IPC error: ${error.message}`, tone: 'error' });
      return;
    }
    const nextNum = `IPC-${new Date().getFullYear()}-${String(ipcs.length + 2).padStart(3, '0')}`;
    setIpcForm((f) => ({ ...f, cert_number: nextNum, gross_amount: '' }));
    setStatusMsg({ text: `IPC ${ipcForm.cert_number} created as Draft.`, tone: 'success' });
    await loadData(projectId);
  };

  const handleCreateVariation = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!projectId) return;
    setStatusMsg(null);
    const { data: authData } = await supabase.auth.getUser();
    const { error } = await supabase.from('variations').insert({
      project_id: projectId,
      subcontract_id: varForm.subcontract_id || null,
      variation_number: varForm.variation_number.trim(),
      description: varForm.description.trim(),
      amount: Number(varForm.amount || 0),
      currency: 'INR',
      status: 'draft',
      created_by: authData.user?.id || null,
    });
    if (error) {
      setStatusMsg({ text: `Variation error: ${error.message}`, tone: 'error' });
      return;
    }
    const nextNum = `VO-${new Date().getFullYear()}-${String(variations.length + 2).padStart(3, '0')}`;
    setVarForm((f) => ({ ...f, variation_number: nextNum, description: '', amount: '' }));
    setStatusMsg({ text: `Variation ${varForm.variation_number} created as Draft.`, tone: 'success' });
    await loadData(projectId);
  };

  const handleTransition = async (
    table: 'subcontracts' | 'payment_certificates' | 'variations',
    id: string,
    label: string,
    nextStatus: string
  ) => {
    setStatusMsg(null);
    const payload: Record<string, unknown> = { status: nextStatus };
    if (nextStatus === 'approved') {
      const { data: authData } = await supabase.auth.getUser();
      payload.approved_by = authData.user?.id || null;
    }
    const { error } = await supabase.from(table).update(payload).eq('id', id);
    if (error) {
      setStatusMsg({ text: `Workflow blocked: ${error.message}`, tone: 'error' });
      return;
    }
    setStatusMsg({ text: `${label} moved to ${nextStatus}.`, tone: 'success' });
    await loadData(projectId);
  };

  const totalContractValue = subcontracts.reduce((s, r) => s + Number(r.contract_value || 0), 0);
  const totalCertified = ipcs.reduce((s, r) => s + Number(r.net_payable || 0), 0);
  const totalVariations = variations.reduce((s, r) => s + Number(r.amount || 0), 0);

  return (
    <div className={styles.container}>
      <PageHeader
        eyebrow="Cost & Commercial"
        title="Subcontracts, IPC & Variations"
        subtitle="Manage subcontractor agreements, GST/TDS payment certificates, and variation approvals in INR."
        actions={
          <select className={styles.select} value={projectId} onChange={(e) => setProjectId(e.target.value)}>
            {projects.length === 0 && <option value="">No projects</option>}
            {projects.map((p) => (
              <option key={p.id} value={p.id}>{p.name}</option>
            ))}
          </select>
        }
      />

      {statusMsg && (
        <div
          className={`${styles.statusBar} ${
            statusMsg.tone === 'error' ? styles.statusError : statusMsg.tone === 'success' ? styles.statusSuccess : ''
          }`}
        >
          {statusMsg.text}
        </div>
      )}

      <div className={styles.kpiGrid}>
        <KpiCard label="Subcontracts" value={subcontracts.length} meta="Active agreements" icon={<FileSignature size={16} />} />
        <KpiCard
          label="Total Contract Value"
          value={canViewRates ? formatINR(totalContractValue) : '—'}
          meta="Committed subcontract sum"
          icon={<ShieldCheck size={16} />}
        />
        <KpiCard
          label="Certified IPCs (Net)"
          value={canViewRates ? formatINR(totalCertified) : '—'}
          meta={`${ipcs.length} certificate(s)`}
          icon={<ReceiptIndianRupee size={16} />}
        />
        <KpiCard
          label="Variation Orders"
          value={canViewRates ? formatINR(totalVariations) : '—'}
          meta={`${variations.length} variation(s)`}
          icon={<GitPullRequest size={16} />}
        />
      </div>

      <div className={styles.twoCol}>
        <Card title="1. Create Subcontract">
          <form onSubmit={handleCreateSubcontract} className={styles.form}>
            <div className={styles.formGrid}>
              <div className={styles.field}>
                <label className={styles.label}>Contract #</label>
                <input className={styles.input} value={scForm.contract_number} onChange={(e) => setScForm({ ...scForm, contract_number: e.target.value })} required />
              </div>
              <div className={styles.field}>
                <label className={styles.label}>Contractor</label>
                <select className={styles.select} value={scForm.contractor_id} onChange={(e) => setScForm({ ...scForm, contractor_id: e.target.value })}>
                  <option value="">Select contractor</option>
                  {contractors.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
                </select>
              </div>
              <div className={styles.field}>
                <label className={styles.label}>Scope / Title</label>
                <input className={styles.input} placeholder="Civil Masonry Package" value={scForm.title} onChange={(e) => setScForm({ ...scForm, title: e.target.value })} required />
              </div>
              <div className={styles.field}>
                <label className={styles.label}>Value (₹)</label>
                <input className={styles.input} type="number" min="0" step="0.01" value={scForm.contract_value} onChange={(e) => setScForm({ ...scForm, contract_value: e.target.value })} required />
              </div>
              <div className={styles.field}>
                <label className={styles.label}>Retention %</label>
                <input className={styles.input} type="number" min="0" max="100" step="0.01" value={scForm.retention_pct} onChange={(e) => setScForm({ ...scForm, retention_pct: e.target.value })} required />
              </div>
            </div>
            <button type="submit" className={styles.primaryBtn}><Plus size={15} /> Create Subcontract</button>
          </form>
        </Card>

        <Card title="2. Create IPC (CGST/SGST/IGST + TDS)">
          <form onSubmit={handleCreateIpc} className={styles.form}>
            <div className={styles.formGrid}>
              <div className={styles.field}>
                <label className={styles.label}>IPC #</label>
                <input className={styles.input} value={ipcForm.cert_number} onChange={(e) => setIpcForm({ ...ipcForm, cert_number: e.target.value })} required />
              </div>
              <div className={styles.field}>
                <label className={styles.label}>Subcontract</label>
                <select className={styles.select} value={ipcForm.subcontract_id} onChange={(e) => setIpcForm({ ...ipcForm, subcontract_id: e.target.value })} required>
                  <option value="">Select subcontract</option>
                  {subcontracts.map((s) => <option key={s.id} value={s.id}>{s.contract_number} - {s.title}</option>)}
                </select>
              </div>
              <div className={styles.field}>
                <label className={styles.label}>Gross (₹)</label>
                <input className={styles.input} type="number" min="0" step="0.01" value={ipcForm.gross_amount} onChange={(e) => setIpcForm({ ...ipcForm, gross_amount: e.target.value })} required />
              </div>
              <div className={styles.field}>
                <label className={styles.label}>Retention %</label>
                <input className={styles.input} type="number" min="0" max="100" step="0.01" value={ipcForm.retention_pct} onChange={(e) => setIpcForm({ ...ipcForm, retention_pct: e.target.value })} />
              </div>
              <div className={styles.field}>
                <label className={styles.label}>GST %</label>
                <input className={styles.input} type="number" min="0" max="28" step="0.01" value={ipcForm.gst_rate} onChange={(e) => setIpcForm({ ...ipcForm, gst_rate: e.target.value })} />
              </div>
              <div className={styles.field}>
                <label className={styles.label}>TDS %</label>
                <input className={styles.input} type="number" min="0" max="20" step="0.01" value={ipcForm.tds_rate} onChange={(e) => setIpcForm({ ...ipcForm, tds_rate: e.target.value })} />
              </div>
              <div className={styles.field}>
                <label className={styles.label}>Supply Type</label>
                <select className={styles.select} value={ipcForm.is_interstate ? 'igst' : 'cgst'} onChange={(e) => setIpcForm({ ...ipcForm, is_interstate: e.target.value === 'igst' })}>
                  <option value="cgst">Intra-state (CGST+SGST)</option>
                  <option value="igst">Inter-state (IGST)</option>
                </select>
              </div>
            </div>
            <div className={styles.preview}>
              <div className={styles.previewItem}>
                <span className={styles.previewLabel}>GST ({ipcForm.is_interstate ? 'IGST' : 'CGST+SGST'})</span>
                <span className={styles.previewVal}>{formatINR(ipcTax.totalGst)}</span>
              </div>
              <div className={styles.previewItem}>
                <span className={styles.previewLabel}>TDS Deducted</span>
                <span className={styles.previewVal}>{formatINR(ipcTax.tdsAmount)}</span>
              </div>
              <div className={styles.previewItem}>
                <span className={styles.previewLabel}>Net Payable · {ipcApprovers.join(' + ')}</span>
                <span className={`${styles.previewVal} ${styles.previewHighlight}`}>{formatINR(ipcTax.netPayable)}</span>
              </div>
            </div>
            <button type="submit" className={styles.primaryBtn}><Plus size={15} /> Create IPC (Draft)</button>
          </form>
        </Card>
      </div>

      <Card title="3. Log Variation Order">
        <form onSubmit={handleCreateVariation} className={styles.form}>
          <div className={styles.formGrid}>
            <div className={styles.field}>
              <label className={styles.label}>Variation #</label>
              <input className={styles.input} value={varForm.variation_number} onChange={(e) => setVarForm({ ...varForm, variation_number: e.target.value })} required />
            </div>
            <div className={styles.field}>
              <label className={styles.label}>Subcontract</label>
              <select className={styles.select} value={varForm.subcontract_id} onChange={(e) => setVarForm({ ...varForm, subcontract_id: e.target.value })}>
                <option value="">General project variation</option>
                {subcontracts.map((s) => <option key={s.id} value={s.id}>{s.contract_number}</option>)}
              </select>
            </div>
            <div className={styles.field}>
              <label className={styles.label}>Description</label>
              <input className={styles.input} placeholder="Extra foundation depth" value={varForm.description} onChange={(e) => setVarForm({ ...varForm, description: e.target.value })} required />
            </div>
            <div className={styles.field}>
              <label className={styles.label}>Amount (₹)</label>
              <input className={styles.input} type="number" step="0.01" value={varForm.amount} onChange={(e) => setVarForm({ ...varForm, amount: e.target.value })} required />
            </div>
          </div>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '8px' }}>
            <span style={{ fontSize: '0.8rem', color: 'var(--text-secondary)' }}>
              Required Approvers: <strong>{varApprovers.join(' + ')}</strong>
            </span>
            <button type="submit" className={styles.primaryBtn}><Plus size={15} /> Create Variation</button>
          </div>
        </form>
      </Card>

      <Card title="Subcontracts & Workflow">
        <div className={styles.tableWrap}>
          <table className={styles.table}>
            <thead>
              <tr>
                <th>Contract #</th>
                <th>Title</th>
                <th className={styles.num}>Value (₹)</th>
                <th className={styles.num}>Retention %</th>
                <th>Status</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {subcontracts.length === 0 ? (
                <tr><td colSpan={6} className={styles.emptyState}>No subcontracts yet.</td></tr>
              ) : subcontracts.map((s) => (
                <tr key={s.id}>
                  <td><strong>{s.contract_number}</strong></td>
                  <td>{s.title}</td>
                  <td className={styles.num}>{canViewRates ? formatINR(Number(s.contract_value)) : '—'}</td>
                  <td className={styles.num}>{s.retention_pct}%</td>
                  <td><StatusBadge status={s.status} /></td>
                  <td>
                    <div className={styles.actionsCell}>
                      {s.status === 'draft' && <button type="button" className={styles.secondaryBtn} onClick={() => handleTransition('subcontracts', s.id, s.contract_number, 'submitted')}>Submit</button>}
                      {s.status === 'submitted' && <button type="button" className={styles.secondaryBtn} onClick={() => handleTransition('subcontracts', s.id, s.contract_number, 'approved')}>Approve</button>}
                      {s.status === 'approved' && <button type="button" className={styles.secondaryBtn} onClick={() => handleTransition('subcontracts', s.id, s.contract_number, 'posted')}>Post</button>}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>

      <Card title="Payment Certificates (IPCs)">
        <div className={styles.tableWrap}>
          <table className={styles.table}>
            <thead>
              <tr>
                <th>IPC #</th>
                <th className={styles.num}>Gross (₹)</th>
                <th className={styles.num}>GST (₹)</th>
                <th className={styles.num}>TDS (₹)</th>
                <th className={styles.num}>Net Payable (₹)</th>
                <th>Status</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {ipcs.length === 0 ? (
                <tr><td colSpan={7} className={styles.emptyState}>No IPCs created yet.</td></tr>
              ) : ipcs.map((i) => (
                <tr key={i.id}>
                  <td><strong>{i.cert_number}</strong></td>
                  <td className={styles.num}>{canViewRates ? formatINR(Number(i.gross_amount)) : '—'}</td>
                  <td className={styles.num}>{canViewRates ? formatINR(Number(i.gst_amount)) : '—'}</td>
                  <td className={styles.num}>{canViewRates ? formatINR(Number(i.tds_amount || 0)) : '—'}</td>
                  <td className={styles.num}><strong>{canViewRates ? formatINR(Number(i.net_payable)) : '—'}</strong></td>
                  <td><StatusBadge status={i.status} /></td>
                  <td>
                    <div className={styles.actionsCell}>
                      {i.status === 'draft' && <button type="button" className={styles.secondaryBtn} onClick={() => handleTransition('payment_certificates', i.id, i.cert_number, 'submitted')}>Submit</button>}
                      {i.status === 'submitted' && <button type="button" className={styles.secondaryBtn} onClick={() => handleTransition('payment_certificates', i.id, i.cert_number, 'approved')}>Approve</button>}
                      {i.status === 'approved' && <button type="button" className={styles.secondaryBtn} onClick={() => handleTransition('payment_certificates', i.id, i.cert_number, 'posted')}>Post</button>}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>
    </div>
  );
}
