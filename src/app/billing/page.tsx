'use client';

import React, { useState, useEffect, useCallback } from 'react';
import { ReceiptIndianRupee, Wallet, Clock, TrendingUp, Plus, Printer, CheckCircle2, Download } from 'lucide-react';
import { Card } from '@/components/Card';
import { PageHeader } from '@/components/ui/PageHeader';
import { KpiCard } from '@/components/ui/KpiCard';
import { StatusBadge } from '@/components/ui/StatusBadge';
import { supabase } from '@/lib/supabase/client';
import { computeClientInvoice, computeProjectMargin } from '@/lib/services/phase3Service';
import { computeIndianTax } from '@/lib/services/taxAndApprovalService';
import { buildTallyVoucherXml, buildGstSummaryCsv } from '@/lib/utils/tallyExport';
import { formatINR } from '@/lib/utils/currency';
import styles from './page.module.css';

interface ProjectOption {
  id: string;
  name: string;
}

interface ClientOption {
  id: string;
  name: string;
}

interface ClientInvoiceRow {
  id: string;
  invoice_number: string;
  client_id: string | null;
  billing_type: 'progress' | 'milestone' | 'cost_plus';
  gross_amount: number;
  retention_pct: number;
  retention_amount: number;
  gst_rate: number;
  gst_amount: number;
  net_receivable: number;
  due_date: string;
  status: string;
  created_at: string;
}

interface AgingRow {
  invoice_id: string;
  invoice_number: string;
  net_receivable: number;
  received_amount: number;
  balance_due: number;
  due_date: string;
  days_overdue: number;
}

export default function BillingPage() {
  const [projects, setProjects] = useState<ProjectOption[]>([]);
  const [clients, setClients] = useState<ClientOption[]>([]);
  const [projectId, setProjectId] = useState('');
  const [invoices, setInvoices] = useState<ClientInvoiceRow[]>([]);
  const [aging, setAging] = useState<AgingRow[]>([]);
  const [marginStats, setMarginStats] = useState({ total_billed: 0, total_actual_cost: 0 });
  const [statusMsg, setStatusMsg] = useState<{ text: string; tone: 'info' | 'success' | 'error' } | null>(null);
  const [savingInvoice, setSavingInvoice] = useState(false);
  const [savingReceipt, setSavingReceipt] = useState(false);

  const defaultDueDate = () => {
    const d = new Date();
    d.setDate(d.getDate() + 30);
    return d.toISOString().slice(0, 10);
  };

  const [invForm, setInvForm] = useState({
    invoice_number: `RA-${new Date().getFullYear()}-001`,
    client_id: '',
    billing_type: 'progress' as 'progress' | 'milestone' | 'cost_plus',
    gross_amount: '',
    retention_pct: '5',
    gst_rate: '18',
    is_interstate: false,
    due_date: defaultDueDate(),
  });

  const [recForm, setRecForm] = useState({
    invoice_id: '',
    receipt_date: new Date().toISOString().slice(0, 10),
    amount: '',
    payment_mode: 'NEFT',
    reference_no: '',
  });

  useEffect(() => {
    supabase.from('projects').select('id, name').then(({ data }) => {
      const list = (data || []) as ProjectOption[];
      setProjects(list);
      if (list.length > 0) setProjectId(list[0].id);
    });
    supabase.from('clients').select('id, name').then(({ data }) => {
      const list = (data || []) as ClientOption[];
      setClients(list);
      if (list.length > 0) setInvForm((f) => ({ ...f, client_id: list[0].id }));
    });
  }, []);

  const loadData = useCallback(async (pid: string) => {
    if (!pid) return;
    const [invRes, agingRes, marginRes] = await Promise.all([
      supabase
        .from('client_invoices')
        .select('id, invoice_number, client_id, billing_type, gross_amount, retention_pct, retention_amount, gst_rate, gst_amount, net_receivable, due_date, status, created_at')
        .eq('project_id', pid)
        .order('created_at', { ascending: false }),
      supabase
        .from('v_receivables_aging')
        .select('invoice_id, invoice_number, net_receivable, received_amount, balance_due, due_date, days_overdue')
        .eq('project_id', pid),
      supabase
        .from('v_project_margin')
        .select('total_billed, total_actual_cost')
        .eq('project_id', pid)
        .maybeSingle(),
    ]);

    const invList = (invRes.data || []) as ClientInvoiceRow[];
    setInvoices(invList);
    setAging((agingRes.data || []) as AgingRow[]);
    if (marginRes.data) {
      setMarginStats({
        total_billed: Number(marginRes.data.total_billed || 0),
        total_actual_cost: Number(marginRes.data.total_actual_cost || 0),
      });
    } else {
      setMarginStats({ total_billed: 0, total_actual_cost: 0 });
    }
    if (invList.length > 0) {
      setRecForm((f) => ({ ...f, invoice_id: f.invoice_id || invList[0].id }));
    }
  }, []);

  useEffect(() => {
    if (projectId) loadData(projectId);
  }, [projectId, loadData]);

  const preview = computeClientInvoice(
    Number(invForm.gross_amount || 0),
    Number(invForm.retention_pct || 0),
    Number(invForm.gst_rate || 0)
  );
  const taxPreview = computeIndianTax({
    taxableAmount: Math.max(0, Number(invForm.gross_amount || 0) - preview.retentionAmount),
    gstRate: Number(invForm.gst_rate || 0),
    isInterstate: invForm.is_interstate,
  });

  const downloadTextFile = (filename: string, content: string, mime: string) => {
    const blob = new Blob([content], { type: mime });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleExportTallyXml = () => {
    const projectName = projects.find((p) => p.id === projectId)?.name || 'Project';
    const vouchers = invoices.map((inv) => {
      const clientName = clients.find((c) => c.id === inv.client_id)?.name || 'Client';
      const taxable = Number(inv.gross_amount) - Number(inv.retention_amount);
      const split = computeIndianTax({ taxableAmount: taxable, gstRate: Number(inv.gst_rate), isInterstate: false });
      return {
        voucherType: 'Sales' as const,
        voucherNumber: inv.invoice_number,
        date: inv.created_at.slice(0, 10),
        partyLedger: clientName,
        expenseOrIncomeLedger: `Contract Revenue - ${projectName}`,
        taxableAmount: taxable,
        cgstAmount: split.cgstAmount,
        sgstAmount: split.sgstAmount,
        igstAmount: split.igstAmount,
        narration: `${projectName} (${inv.billing_type})`,
      };
    });
    downloadTextFile(`buildora_tally_${projectName.replace(/\s+/g, '_')}.xml`, buildTallyVoucherXml(vouchers), 'application/xml');
  };

  const handleExportGstCsv = () => {
    const projectName = projects.find((p) => p.id === projectId)?.name || 'Project';
    const rows = invoices.map((inv) => {
      const clientName = clients.find((c) => c.id === inv.client_id)?.name || 'Client';
      const taxable = Number(inv.gross_amount) - Number(inv.retention_amount);
      const split = computeIndianTax({ taxableAmount: taxable, gstRate: Number(inv.gst_rate), isInterstate: false });
      return {
        docType: 'Client Invoice',
        docNumber: inv.invoice_number,
        date: inv.created_at.slice(0, 10),
        party: clientName,
        taxableAmount: taxable,
        cgstAmount: split.cgstAmount,
        sgstAmount: split.sgstAmount,
        igstAmount: split.igstAmount,
        tdsAmount: 0,
        netAmount: Number(inv.net_receivable),
      };
    });
    downloadTextFile(`buildora_gst_${projectName.replace(/\s+/g, '_')}.csv`, buildGstSummaryCsv(rows), 'text/csv');
  };

  const handleGenerateInvoice = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!projectId) {
      setStatusMsg({ text: 'Select a project first.', tone: 'error' });
      return;
    }
    const gross = Number(invForm.gross_amount);
    if (!gross || gross <= 0) {
      setStatusMsg({ text: 'Gross amount must be greater than 0.', tone: 'error' });
      return;
    }

    setSavingInvoice(true);
    setStatusMsg(null);
    const { data: authData } = await supabase.auth.getUser();

    const { error } = await supabase.from('client_invoices').insert({
      project_id: projectId,
      client_id: invForm.client_id || null,
      invoice_number: invForm.invoice_number.trim(),
      billing_type: invForm.billing_type,
      gross_amount: gross,
      retention_pct: Number(invForm.retention_pct || 0),
      retention_amount: preview.retentionAmount,
      gst_rate: Number(invForm.gst_rate || 0),
      gst_amount: taxPreview.totalGst,
      is_interstate: invForm.is_interstate,
      cgst_rate: taxPreview.cgstRate,
      cgst_amount: taxPreview.cgstAmount,
      sgst_rate: taxPreview.sgstRate,
      sgst_amount: taxPreview.sgstAmount,
      igst_rate: taxPreview.igstRate,
      igst_amount: taxPreview.igstAmount,
      net_receivable: taxPreview.netPayable,
      due_date: invForm.due_date,
      currency: 'INR',
      status: 'draft',
      created_by: authData.user?.id || null,
    });

    setSavingInvoice(false);
    if (error) {
      setStatusMsg({ text: `Failed to generate invoice: ${error.message}`, tone: 'error' });
      return;
    }
    const nextNum = `RA-${new Date().getFullYear()}-${String(invoices.length + 2).padStart(3, '0')}`;
    setInvForm((f) => ({ ...f, invoice_number: nextNum, gross_amount: '' }));
    setStatusMsg({ text: `Invoice ${invForm.invoice_number} generated as Draft.`, tone: 'success' });
    await loadData(projectId);
  };

  const handleRecordReceipt = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!projectId || !recForm.invoice_id) {
      setStatusMsg({ text: 'Select an invoice to record a receipt.', tone: 'error' });
      return;
    }
    const amt = Number(recForm.amount);
    if (!amt || amt <= 0) {
      setStatusMsg({ text: 'Receipt amount must be greater than 0.', tone: 'error' });
      return;
    }

    setSavingReceipt(true);
    setStatusMsg(null);
    const { data: authData } = await supabase.auth.getUser();

    const { error } = await supabase.from('client_receipts').insert({
      project_id: projectId,
      invoice_id: recForm.invoice_id,
      receipt_date: recForm.receipt_date,
      amount: amt,
      payment_mode: recForm.payment_mode,
      reference_no: recForm.reference_no.trim() || null,
      currency: 'INR',
      created_by: authData.user?.id || null,
    });

    setSavingReceipt(false);
    if (error) {
      setStatusMsg({ text: `Failed to record receipt: ${error.message}`, tone: 'error' });
      return;
    }
    setRecForm((f) => ({ ...f, amount: '', reference_no: '' }));
    setStatusMsg({ text: `Receipt of ${formatINR(amt)} recorded.`, tone: 'success' });
    await loadData(projectId);
  };

  const handleStatusChange = async (inv: ClientInvoiceRow, nextStatus: string) => {
    setStatusMsg(null);
    const updatePayload: Record<string, unknown> = { status: nextStatus };
    if (nextStatus === 'approved') {
      const { data: authData } = await supabase.auth.getUser();
      updatePayload.approved_by = authData.user?.id || null;
    }

    const { error } = await supabase
      .from('client_invoices')
      .update(updatePayload)
      .eq('id', inv.id);

    if (error) {
      setStatusMsg({ text: `Workflow blocked: ${error.message}`, tone: 'error' });
      return;
    }
    setStatusMsg({ text: `Invoice ${inv.invoice_number} moved to ${nextStatus}.`, tone: 'success' });
    await loadData(projectId);
  };

  const handlePrintInvoice = (inv: ClientInvoiceRow) => {
    const projectName = projects.find((p) => p.id === projectId)?.name || 'Project';
    const clientName = clients.find((c) => c.id === inv.client_id)?.name || 'Client';
    const taxable = Number(inv.gross_amount) - Number(inv.retention_amount);

    const html = `<!doctype html>
<html>
<head>
  <title>Tax Invoice - ${inv.invoice_number}</title>
  <style>
    body { font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Arial, sans-serif; color: #0f172a; margin: 40px; }
    .top { display: flex; justify-content: space-between; border-bottom: 2px solid #0f172a; padding-bottom: 16px; margin-bottom: 24px; }
    .brand { font-size: 22px; font-weight: 800; color: #0f172a; }
    .brand span { color: #d97706; }
    .meta { font-size: 13px; color: #475569; line-height: 1.6; }
    h2 { margin: 0 0 4px; font-size: 18px; }
    table { width: 100%; border-collapse: collapse; margin-top: 24px; }
    th, td { border: 1px solid #cbd5e1; padding: 10px 12px; font-size: 13px; }
    th { background: #f1f5f9; text-align: left; }
    .num { text-align: right; font-variant-numeric: tabular-nums; }
    .total td { font-weight: 700; font-size: 15px; background: #fef3c7; }
    .foot { margin-top: 40px; font-size: 12px; color: #64748b; display: flex; justify-content: space-between; }
    @media print { .no-print { display: none; } }
  </style>
</head>
<body>
  <div class="top">
    <div>
      <div class="brand">Buildora <span>ERP</span></div>
      <div class="meta">GST Tax Invoice / RA Bill<br/>Project: <strong>${projectName}</strong></div>
    </div>
    <div style="text-align:right">
      <h2>${inv.invoice_number}</h2>
      <div class="meta">
        Type: ${inv.billing_type.replace('_', ' ').toUpperCase()}<br/>
        Status: ${inv.status.toUpperCase()}<br/>
        Date: ${new Date(inv.created_at).toLocaleDateString('en-IN')}<br/>
        Due Date: ${new Date(inv.due_date).toLocaleDateString('en-IN')}
      </div>
    </div>
  </div>
  <div class="meta"><strong>Bill To:</strong> ${clientName}</div>
  <table>
    <thead>
      <tr><th>Description</th><th class="num">Amount (INR)</th></tr>
    </thead>
    <tbody>
      <tr><td>Gross Certified Value (${inv.billing_type.replace('_', ' ')})</td><td class="num">${formatINR(Number(inv.gross_amount))}</td></tr>
      <tr><td>Less: Retention (${inv.retention_pct}%)</td><td class="num">- ${formatINR(Number(inv.retention_amount))}</td></tr>
      <tr><td>Taxable Value</td><td class="num">${formatINR(taxable)}</td></tr>
      <tr><td>Add: GST (${inv.gst_rate}%)</td><td class="num">${formatINR(Number(inv.gst_amount))}</td></tr>
      <tr class="total"><td>Net Receivable (INR)</td><td class="num">${formatINR(Number(inv.net_receivable))}</td></tr>
    </tbody>
  </table>
  <div class="foot">
    <div>Currency: INR | Generated by Buildora Construction ERP · AppMatix Solutions</div>
    <div>Authorized Signatory: _______________________</div>
  </div>
  <script>window.onload = function(){ window.print(); }</script>
</body>
</html>`;

    const win = window.open('', '_blank', 'width=820,height=900');
    if (win) {
      win.document.write(html);
      win.document.close();
    }
  };

  const totalReceived = aging.reduce((acc, r) => acc + Number(r.received_amount || 0), 0);
  const totalBalance = aging.reduce((acc, r) => acc + Number(r.balance_due || 0), 0);
  const margin = computeProjectMargin(marginStats.total_billed, marginStats.total_actual_cost);

  return (
    <div className={styles.container}>
      <PageHeader
        eyebrow="Cost & Commercial"
        title="Client Billing & Invoices"
        subtitle="Generate GST RA bills & milestone invoices, record receipts, and track receivables aging in INR."
        actions={
          <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap', alignItems: 'center' }}>
            <select className={styles.select} value={projectId} onChange={(e) => setProjectId(e.target.value)}>
              {projects.length === 0 && <option value="">No projects</option>}
              {projects.map((p) => (
                <option key={p.id} value={p.id}>{p.name}</option>
              ))}
            </select>
            <button type="button" className={styles.secondaryBtn} onClick={handleExportTallyXml} disabled={invoices.length === 0}>
              <Download size={13} /> Tally XML
            </button>
            <button type="button" className={styles.secondaryBtn} onClick={handleExportGstCsv} disabled={invoices.length === 0}>
              <Download size={13} /> GST CSV
            </button>
          </div>
        }
      />

      {statusMsg && (
        <div
          className={`${styles.statusBar} ${
            statusMsg.tone === 'error'
              ? styles.statusError
              : statusMsg.tone === 'success'
              ? styles.statusSuccess
              : ''
          }`}
        >
          {statusMsg.text}
        </div>
      )}

      <div className={styles.kpiGrid}>
        <KpiCard
          label="Total Billed (Posted)"
          value={formatINR(marginStats.total_billed)}
          meta="Net receivable from posted invoices"
          icon={<ReceiptIndianRupee size={16} />}
        />
        <KpiCard
          label="Total Received"
          value={formatINR(totalReceived)}
          meta="Cleared client receipts"
          tone="positive"
          icon={<Wallet size={16} />}
        />
        <KpiCard
          label="Balance Due"
          value={formatINR(totalBalance)}
          meta={`${aging.filter((a) => a.days_overdue > 0 && a.balance_due > 0).length} overdue invoice(s)`}
          tone={totalBalance > 0 ? 'negative' : 'default'}
          icon={<Clock size={16} />}
        />
        <KpiCard
          label="Project Margin"
          value={formatINR(margin.margin)}
          meta={`${margin.marginPct}% margin vs actual cost`}
          tone={margin.margin >= 0 ? 'positive' : 'negative'}
          icon={<TrendingUp size={16} />}
        />
      </div>

      <div className={styles.twoCol}>
        <Card title="Generate Client Invoice / RA Bill">
          <form onSubmit={handleGenerateInvoice} className={styles.form}>
            <div className={styles.formGrid}>
              <div className={styles.field}>
                <label className={styles.label}>Invoice #</label>
                <input
                  className={styles.input}
                  value={invForm.invoice_number}
                  onChange={(e) => setInvForm({ ...invForm, invoice_number: e.target.value })}
                  required
                />
              </div>
              <div className={styles.field}>
                <label className={styles.label}>Client</label>
                <select
                  className={styles.select}
                  value={invForm.client_id}
                  onChange={(e) => setInvForm({ ...invForm, client_id: e.target.value })}
                >
                  <option value="">Select client</option>
                  {clients.map((c) => (
                    <option key={c.id} value={c.id}>{c.name}</option>
                  ))}
                </select>
              </div>
              <div className={styles.field}>
                <label className={styles.label}>Billing Type</label>
                <select
                  className={styles.select}
                  value={invForm.billing_type}
                  onChange={(e) =>
                    setInvForm({ ...invForm, billing_type: e.target.value as 'progress' | 'milestone' | 'cost_plus' })
                  }
                >
                  <option value="progress">Progress (RA Bill)</option>
                  <option value="milestone">Milestone</option>
                  <option value="cost_plus">Cost Plus</option>
                </select>
              </div>
              <div className={styles.field}>
                <label className={styles.label}>Gross Amount (₹)</label>
                <input
                  className={styles.input}
                  type="number"
                  min="0"
                  step="0.01"
                  placeholder="500000"
                  value={invForm.gross_amount}
                  onChange={(e) => setInvForm({ ...invForm, gross_amount: e.target.value })}
                  required
                />
              </div>
              <div className={styles.field}>
                <label className={styles.label}>Retention %</label>
                <input
                  className={styles.input}
                  type="number"
                  min="0"
                  max="100"
                  step="0.01"
                  value={invForm.retention_pct}
                  onChange={(e) => setInvForm({ ...invForm, retention_pct: e.target.value })}
                  required
                />
              </div>
              <div className={styles.field}>
                <label className={styles.label}>GST Rate %</label>
                <input
                  className={styles.input}
                  type="number"
                  min="0"
                  max="28"
                  step="0.01"
                  value={invForm.gst_rate}
                  onChange={(e) => setInvForm({ ...invForm, gst_rate: e.target.value })}
                  required
                />
              </div>
              <div className={styles.field}>
                <label className={styles.label}>Supply Type (GST)</label>
                <select
                  className={styles.select}
                  value={invForm.is_interstate ? 'igst' : 'cgst_sgst'}
                  onChange={(e) => setInvForm({ ...invForm, is_interstate: e.target.value === 'igst' })}
                >
                  <option value="cgst_sgst">Intra-state (CGST + SGST)</option>
                  <option value="igst">Inter-state (IGST)</option>
                </select>
              </div>
              <div className={styles.field}>
                <label className={styles.label}>Due Date</label>
                <input
                  className={styles.input}
                  type="date"
                  value={invForm.due_date}
                  onChange={(e) => setInvForm({ ...invForm, due_date: e.target.value })}
                  required
                />
              </div>
            </div>

            <div className={styles.preview}>
              <div className={styles.previewItem}>
                <span className={styles.previewLabel}>Retention</span>
                <span className={styles.previewVal}>{formatINR(preview.retentionAmount)}</span>
              </div>
              <div className={styles.previewItem}>
                <span className={styles.previewLabel}>GST</span>
                <span className={styles.previewVal}>{formatINR(preview.gstAmount)}</span>
              </div>
              <div className={styles.previewItem}>
                <span className={styles.previewLabel}>Net Receivable</span>
                <span className={`${styles.previewVal} ${styles.previewHighlight}`}>
                  {formatINR(preview.netReceivable)}
                </span>
              </div>
            </div>

            <button type="submit" className={styles.primaryBtn} disabled={savingInvoice}>
              <Plus size={16} />
              {savingInvoice ? 'Generating...' : 'Generate Invoice (Draft)'}
            </button>
          </form>
        </Card>

        <Card title="Record Client Receipt">
          <form onSubmit={handleRecordReceipt} className={styles.form}>
            <div className={styles.formGrid}>
              <div className={styles.field}>
                <label className={styles.label}>Invoice</label>
                <select
                  className={styles.select}
                  value={recForm.invoice_id}
                  onChange={(e) => setRecForm({ ...recForm, invoice_id: e.target.value })}
                  required
                >
                  <option value="">Select invoice</option>
                  {invoices.map((inv) => (
                    <option key={inv.id} value={inv.id}>
                      {inv.invoice_number} — {formatINR(Number(inv.net_receivable))} ({inv.status})
                    </option>
                  ))}
                </select>
              </div>
              <div className={styles.field}>
                <label className={styles.label}>Amount Received (₹)</label>
                <input
                  className={styles.input}
                  type="number"
                  min="0"
                  step="0.01"
                  placeholder="100000"
                  value={recForm.amount}
                  onChange={(e) => setRecForm({ ...recForm, amount: e.target.value })}
                  required
                />
              </div>
              <div className={styles.field}>
                <label className={styles.label}>Receipt Date</label>
                <input
                  className={styles.input}
                  type="date"
                  value={recForm.receipt_date}
                  onChange={(e) => setRecForm({ ...recForm, receipt_date: e.target.value })}
                  required
                />
              </div>
              <div className={styles.field}>
                <label className={styles.label}>Payment Mode</label>
                <select
                  className={styles.select}
                  value={recForm.payment_mode}
                  onChange={(e) => setRecForm({ ...recForm, payment_mode: e.target.value })}
                >
                  <option value="NEFT">NEFT</option>
                  <option value="RTGS">RTGS</option>
                  <option value="UPI">UPI</option>
                  <option value="Cheque">Cheque</option>
                </select>
              </div>
              <div className={styles.field}>
                <label className={styles.label}>Reference / UTR #</label>
                <input
                  className={styles.input}
                  placeholder="UTR / Cheque no."
                  value={recForm.reference_no}
                  onChange={(e) => setRecForm({ ...recForm, reference_no: e.target.value })}
                />
              </div>
            </div>

            <button type="submit" className={styles.primaryBtn} disabled={savingReceipt}>
              <CheckCircle2 size={16} />
              {savingReceipt ? 'Saving...' : 'Record Receipt'}
            </button>
          </form>
        </Card>
      </div>

      <Card title="Client Invoices & Workflow">
        <div className={styles.tableWrap}>
          <table className={styles.table}>
            <thead>
              <tr>
                <th>Invoice #</th>
                <th>Type</th>
                <th className={styles.num}>Gross (₹)</th>
                <th className={styles.num}>Retention (₹)</th>
                <th className={styles.num}>GST (₹)</th>
                <th className={styles.num}>Net Receivable (₹)</th>
                <th>Due Date</th>
                <th>Status</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {invoices.length === 0 ? (
                <tr>
                  <td colSpan={9} className={styles.emptyState}>
                    No client invoices generated yet for this project.
                  </td>
                </tr>
              ) : (
                invoices.map((inv) => (
                  <tr key={inv.id}>
                    <td><strong>{inv.invoice_number}</strong></td>
                    <td style={{ textTransform: 'capitalize' }}>{inv.billing_type.replace('_', ' ')}</td>
                    <td className={styles.num}>{formatINR(Number(inv.gross_amount))}</td>
                    <td className={styles.num}>{formatINR(Number(inv.retention_amount))}</td>
                    <td className={styles.num}>{formatINR(Number(inv.gst_amount))}</td>
                    <td className={styles.num}><strong>{formatINR(Number(inv.net_receivable))}</strong></td>
                    <td>{new Date(inv.due_date).toLocaleDateString('en-IN')}</td>
                    <td><StatusBadge status={inv.status} /></td>
                    <td>
                      <div className={styles.actionsCell}>
                        {inv.status === 'draft' && (
                          <button type="button" className={styles.secondaryBtn} onClick={() => handleStatusChange(inv, 'submitted')}>
                            Submit
                          </button>
                        )}
                        {inv.status === 'submitted' && (
                          <button type="button" className={styles.secondaryBtn} onClick={() => handleStatusChange(inv, 'approved')}>
                            Approve
                          </button>
                        )}
                        {inv.status === 'approved' && (
                          <button type="button" className={styles.secondaryBtn} onClick={() => handleStatusChange(inv, 'posted')}>
                            Post
                          </button>
                        )}
                        <button type="button" className={styles.secondaryBtn} onClick={() => handlePrintInvoice(inv)}>
                          <Printer size={12} /> Print / PDF
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </Card>

      <Card title="Receivables Aging (Posted Invoices)">
        <div className={styles.tableWrap}>
          <table className={styles.table}>
            <thead>
              <tr>
                <th>Invoice #</th>
                <th className={styles.num}>Net Receivable (₹)</th>
                <th className={styles.num}>Received (₹)</th>
                <th className={styles.num}>Balance Due (₹)</th>
                <th>Due Date</th>
                <th className={styles.num}>Days Overdue</th>
              </tr>
            </thead>
            <tbody>
              {aging.length === 0 ? (
                <tr>
                  <td colSpan={6} className={styles.emptyState}>
                    No posted invoices in receivables aging yet.
                  </td>
                </tr>
              ) : (
                aging.map((r) => (
                  <tr key={r.invoice_id}>
                    <td><strong>{r.invoice_number}</strong></td>
                    <td className={styles.num}>{formatINR(Number(r.net_receivable))}</td>
                    <td className={styles.num}>{formatINR(Number(r.received_amount))}</td>
                    <td className={styles.num}><strong>{formatINR(Number(r.balance_due))}</strong></td>
                    <td>{new Date(r.due_date).toLocaleDateString('en-IN')}</td>
                    <td className={styles.num}>
                      {r.days_overdue > 0 ? <StatusBadge status={`${r.days_overdue}d overdue`} variant="danger" /> : <StatusBadge status="Current" variant="success" />}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </Card>
    </div>
  );
}
