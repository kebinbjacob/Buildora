'use client';

import { useState, useEffect, useMemo } from 'react';
import { getPurchaseOrders, createPurchaseOrder, updatePurchaseOrder, deletePurchaseOrder, PurchaseOrder, POLineItem } from '@/lib/services/resourceService';
import { getVendors, Vendor } from '@/lib/services/crmService';
import { getProjects, Project } from '@/lib/services/projectService';
import styles from '../expenses/expenses.module.css';
import { getCompanySettings } from '@/lib/services/settingsService';

export default function ProcurementPage() {
  const [pos, setPos] = useState<PurchaseOrder[]>([]);
  const [vendors, setVendors] = useState<Vendor[]>([]);
  const [projects, setProjects] = useState<Project[]>([]);
  const [companySettings, setCompanySettings] = useState<any>({});
  
  const [loading, setLoading] = useState(true);
  const [showModal, setShowModal] = useState(false);
  const [previewPO, setPreviewPO] = useState<PurchaseOrder | null>(null);
  const [saving, setSaving] = useState(false);
  
  const [editingId, setEditingId] = useState<string | null>(null);
  const [form, setForm] = useState({
    po_number: '',
    vendor_id: '',
    project_id: '',
    order_date: new Date().toISOString().split('T')[0],
    expected_delivery: '',
    status: 'Draft',
    tax_amount: 0,
    freight_amount: 0,
    discount_amount: 0
  });
  
  const [lineItems, setLineItems] = useState<POLineItem[]>([]);

  useEffect(() => {
    loadData();
  }, []);

  async function loadData() {
    setLoading(true);
    try {
      const [posData, vData, pData, settingsData] = await Promise.all([
        getPurchaseOrders(),
        getVendors(),
        getProjects(),
        getCompanySettings()
      ]);
      setPos(posData);
      setVendors(vData);
      setProjects(pData);
      setCompanySettings(settingsData);
    } catch (e) {
      console.error(e);
    } finally {
      setLoading(false);
    }
  }

  const subtotal = useMemo(() => {
    return lineItems.reduce((acc, item) => acc + (Number(item.quantity || 0) * Number(item.unit_price || 0)), 0);
  }, [lineItems]);

  const computedTotal = useMemo(() => {
    return subtotal + Number(form.tax_amount || 0) + Number(form.freight_amount || 0) - Number(form.discount_amount || 0);
  }, [subtotal, form.tax_amount, form.freight_amount, form.discount_amount]);

  const generatePONumber = () => {
    const year = new Date().getFullYear();
    const prefix = `PO-${year}-`;
    const currentYearPOs = pos.filter(p => p.po_number?.toUpperCase().startsWith(prefix));
    if (currentYearPOs.length === 0) return `${prefix}001`;
    
    const maxNum = currentYearPOs.reduce((max, p) => {
      const parts = p.po_number.split('-');
      if (parts.length >= 3) {
        const numPart = parseInt(parts[2], 10);
        if (!isNaN(numPart) && numPart > max) return numPart;
      }
      return max;
    }, 0);
    
    return `${prefix}${(maxNum + 1).toString().padStart(3, '0')}`;
  };

  const openModal = (po?: PurchaseOrder) => {
    if (po) {
      setEditingId(po.id!);
      setForm({
        po_number: po.po_number,
        vendor_id: po.vendor_id,
        project_id: po.project_id || '',
        order_date: po.order_date,
        expected_delivery: po.expected_delivery || '',
        status: po.status,
        tax_amount: po.tax_amount || 0,
        freight_amount: po.freight_amount || 0,
        discount_amount: po.discount_amount || 0
      });
      setLineItems(po.line_items || []);
    } else {
      setEditingId(null);
      setForm({
        po_number: generatePONumber(),
        vendor_id: '',
        project_id: '',
        order_date: new Date().toISOString().split('T')[0],
        expected_delivery: '',
        status: 'Draft',
        tax_amount: 0,
        freight_amount: 0,
        discount_amount: 0
      });
      setLineItems([{ description: '', quantity: 1, unit_price: 0 }]);
    }
    setShowModal(true);
  };

  const updateLineItem = (index: number, field: keyof POLineItem, value: string | number) => {
    const updated = [...lineItems];
    updated[index] = { ...updated[index], [field]: value };
    setLineItems(updated);
  };

  const removeLineItem = (index: number) => {
    setLineItems(lineItems.filter((_, idx) => idx !== index));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    
    // Validation
    if (lineItems.length === 0) {
      alert("Please add at least one line item.");
      return;
    }
    for (const item of lineItems) {
      if (!item.description) return alert("Line item description is required.");
      if (item.quantity <= 0) return alert("Quantities must be positive.");
      if (item.unit_price < 0) return alert("Unit price cannot be negative.");
    }
    if (form.expected_delivery && form.expected_delivery < form.order_date) {
       // Just a warning for delivery dates, allow if user insists (might be historical)
       if (!confirm("Expected delivery date is before the order date. Continue?")) return;
    }
    
    // Duplicate check
    const duplicate = pos.find(p => p.po_number.toLowerCase() === form.po_number.toLowerCase() && p.id !== editingId);
    if (duplicate) {
      alert("PO Number already exists. Please choose a unique PO Number.");
      return;
    }

    setSaving(true);
    try {
      const payload: Partial<PurchaseOrder> = {
        po_number: form.po_number,
        vendor_id: form.vendor_id,
        project_id: form.project_id || null,
        order_date: form.order_date,
        expected_delivery: form.expected_delivery || null,
        status: form.status,
        total_amount: computedTotal,
        tax_amount: Number(form.tax_amount || 0),
        freight_amount: Number(form.freight_amount || 0),
        discount_amount: Number(form.discount_amount || 0),
        line_items: lineItems
      };

      if (editingId) {
        await updatePurchaseOrder(editingId, payload);
      } else {
        await createPurchaseOrder(payload);
      }
      setShowModal(false);
      loadData();
    } catch (err: any) {
      alert(err.message || 'Failed to save PO');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (id: string, po_number: string) => {
    if (!confirm(`Are you sure you want to delete PO ${po_number}?`)) return;
    try {
      await deletePurchaseOrder(id);
      loadData();
    } catch (err: any) {
      alert(err.message || 'Failed to delete');
    }
  };

  const handlePrint = (po: PurchaseOrder) => {
    const v = vendors.find(v => v.id === po.vendor_id);
    const p = projects.find(p => p.id === po.project_id);
    
    const sub = (po.line_items || []).reduce((acc, item) => acc + (Number(item.quantity||0) * Number(item.unit_price||0)), 0);

    const printHtml = `
      <html>
        <head>
          <title>PO ${po.po_number}</title>
          <style>
            body { font-family: 'Helvetica Neue', Helvetica, Arial, sans-serif; color: #333; padding: 40px; }
            h1 { font-size: 28px; color: #111; margin-bottom: 5px; }
            .header-grid { display: flex; justify-content: space-between; margin-bottom: 40px; }
            .company-details { font-size: 14px; color: #555; }
            .po-details { text-align: right; }
            .po-details p { margin: 4px 0; }
            .status-badge { display: inline-block; padding: 4px 8px; border-radius: 4px; background: #eee; font-weight: bold; font-size: 14px; }
            table { width: 100%; border-collapse: collapse; margin-bottom: 30px; }
            th { background: #f8f9fa; border-bottom: 2px solid #ddd; padding: 12px 8px; text-align: left; }
            td { padding: 12px 8px; border-bottom: 1px solid #ddd; }
            .num { text-align: right; }
            .totals { width: 300px; float: right; margin-top: 20px; }
            .totals table th, .totals table td { padding: 8px; border: none; border-bottom: 1px solid #eee; }
            .totals table tr:last-child td, .totals table tr:last-child th { border-bottom: none; font-weight: bold; font-size: 18px; border-top: 2px solid #333; }
            .signatures { margin-top: 80px; display: flex; justify-content: space-between; }
            .sig-box { width: 200px; border-top: 1px solid #333; padding-top: 5px; text-align: center; }
          </style>
        </head>
        <body>
          <div class="header-grid">
            <div class="company-details">
              <h1>PURCHASE ORDER</h1>
              <strong>${companySettings?.companyName || 'Company Name'}</strong><br/>
              ${companySettings?.address || 'Company Address'}<br/>
              Registration: ${companySettings?.registrationNumber || 'N/A'}
            </div>
            <div class="po-details">
              <span class="status-badge">${po.status}</span>
              <p><strong>PO Number:</strong> ${po.po_number}</p>
              <p><strong>Date:</strong> ${po.order_date}</p>
              <p><strong>Expected Delivery:</strong> ${po.expected_delivery || 'N/A'}</p>
              <p><strong>Vendor:</strong> ${v?.name || 'N/A'}</p>
              <p><strong>Project:</strong> ${p?.name || 'N/A'}</p>
            </div>
          </div>
          
          <table>
            <thead>
              <tr>
                <th>Description</th>
                <th class="num">Qty</th>
                <th class="num">Unit Price (INR)</th>
                <th class="num">Amount (INR)</th>
              </tr>
            </thead>
            <tbody>
              ${(po.line_items || []).map(item => `
                <tr>
                  <td>${item.description}</td>
                  <td class="num">${item.quantity}</td>
                  <td class="num">${Number(item.unit_price).toLocaleString('en-IN', {minimumFractionDigits:2})}</td>
                  <td class="num">${(Number(item.quantity) * Number(item.unit_price)).toLocaleString('en-IN', {minimumFractionDigits:2})}</td>
                </tr>
              `).join('')}
            </tbody>
          </table>

          <div class="totals">
            <table>
              <tr>
                <th>Subtotal</th>
                <td class="num">${sub.toLocaleString('en-IN', {minimumFractionDigits:2})}</td>
              </tr>
              ${po.discount_amount ? `<tr><th>Discount</th><td class="num">- ${Number(po.discount_amount).toLocaleString('en-IN', {minimumFractionDigits:2})}</td></tr>` : ''}
              ${po.freight_amount ? `<tr><th>Freight</th><td class="num">${Number(po.freight_amount).toLocaleString('en-IN', {minimumFractionDigits:2})}</td></tr>` : ''}
              ${po.tax_amount ? `<tr><th>Tax</th><td class="num">${Number(po.tax_amount).toLocaleString('en-IN', {minimumFractionDigits:2})}</td></tr>` : ''}
              <tr>
                <th>Total (INR)</th>
                <td class="num">${Number(po.total_amount).toLocaleString('en-IN', {minimumFractionDigits:2})}</td>
              </tr>
            </table>
          </div>

          <div style="clear: both;"></div>

          <div class="signatures">
            <div class="sig-box">Prepared By</div>
            <div class="sig-box">Authorized Signature</div>
          </div>
          <script>
            window.onload = () => { window.print(); }
          </script>
        </body>
      </html>
    `;

    const printWin = window.open('', '_blank');
    if (printWin) {
      printWin.document.open();
      printWin.document.write(printHtml);
      printWin.document.close();
    } else {
      alert("Please allow popups to print.");
    }
  };

  const getStatusColor = (status: string) => {
    switch(status) {
      case 'Draft': return { bg: 'rgba(255,255,255,0.05)', color: '#cbd5e1' };
      case 'Pending Approval': return { bg: 'rgba(234, 179, 8, 0.2)', color: '#fde047' };
      case 'Approved': return { bg: 'rgba(56, 189, 248, 0.2)', color: '#7dd3fc' };
      case 'Ordered': return { bg: 'rgba(99,102,241,0.2)', color: '#818cf8' };
      case 'Partially Received': return { bg: 'rgba(249, 115, 22, 0.2)', color: '#fdba74' };
      case 'Received': return { bg: 'rgba(16, 185, 129, 0.2)', color: '#6ee7b7' };
      case 'Paid': return { bg: 'rgba(34, 197, 94, 0.2)', color: '#86efac' };
      case 'Cancelled': return { bg: 'rgba(239, 68, 68, 0.2)', color: '#fca5a5' };
      default: return { bg: 'rgba(99,102,241,0.2)', color: '#818cf8' };
    }
  };

  return (
    <div className={styles.container}>
      <header className={styles.header}>
        <div>
          <h1 className={styles.title}>Procurement</h1>
          <p className={styles.subtitle}>Manage purchase orders and vendor requisitions</p>
        </div>
        <button className={styles.primaryBtn} onClick={() => openModal()}>+ Create PO</button>
      </header>

      <div className={styles.tableCard}>
        {loading ? (
          <div className={styles.loading}>Loading purchase orders...</div>
        ) : (
          <table className={styles.table}>
            <thead>
              <tr>
                <th>PO Number</th>
                <th>Vendor</th>
                <th>Project</th>
                <th>Date</th>
                <th>Expected Delivery</th>
                <th>Total</th>
                <th>Status</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {pos.map(po => {
                const sColor = getStatusColor(po.status);
                const isOverdue = po.expected_delivery && (po.status === 'Ordered' || po.status === 'Approved' || po.status === 'Partially Received') && new Date(po.expected_delivery) < new Date();
                return (
                  <tr key={po.id}>
                    <td className={styles.boldCell}>{po.po_number}</td>
                    <td>{po.vendors?.name || '--'}</td>
                    <td>{po.projects?.name || 'Overhead'}</td>
                    <td className={styles.subCell}>{po.order_date}</td>
                    <td className={styles.subCell}>
                      {po.expected_delivery || '--'}
                      {isOverdue && <span style={{ color: '#ef4444', marginLeft: '6px', fontSize: '11px', fontWeight: 'bold' }}>(Overdue)</span>}
                    </td>
                    <td className={styles.boldCell}>INR {po.total_amount?.toLocaleString('en-IN', {minimumFractionDigits:2})}</td>
                    <td><span className={styles.categoryBadge} style={{ background: sColor.bg, color: sColor.color }}>{po.status}</span></td>
                    <td>
                      <div style={{ display: 'flex', gap: '6px', alignItems: 'center' }}>
                        <button className={styles.actionSelect} onClick={() => setPreviewPO(po)} style={{ background: '#3b82f6', color: 'white', border: 'none' }}>Preview</button>
                        {po.status !== 'Paid' && <button className={styles.actionSelect} onClick={() => openModal(po)}>Edit</button>}
                        {po.status !== 'Paid' && <button className={styles.deleteBtn} onClick={() => handleDelete(po.id!, po.po_number)}>Delete</button>}
                        {po.status === 'Paid' && <button className={styles.deleteBtn} onClick={() => { setEditingId(po.id!); setForm({ po_number: po.po_number, vendor_id: po.vendor_id, project_id: po.project_id || '', order_date: po.order_date, expected_delivery: po.expected_delivery || '', status: 'Cancelled', tax_amount: po.tax_amount || 0, freight_amount: po.freight_amount || 0, discount_amount: po.discount_amount || 0 }); setLineItems(po.line_items || []); setTimeout(() => handleSubmit(new Event('submit') as any), 100); }} title="Void this paid order">Void</button>}
                      </div>
                    </td>
                  </tr>
                )
              })}
              {pos.length === 0 && <tr><td colSpan={8} className={styles.loading}>No purchase orders found.</td></tr>}
            </tbody>
          </table>
        )}
      </div>

      {showModal && (
        <div className={styles.overlay} onClick={() => setShowModal(false)}>
          <div className={styles.modal} onClick={e => e.stopPropagation()} style={{ maxWidth: '800px' }}>
            <div className={styles.modalHeader}>
              <h2 className={styles.modalTitle}>{editingId ? 'Edit Purchase Order' : 'Create Purchase Order'}</h2>
              <button className={styles.closeBtn} onClick={() => setShowModal(false)}>✕</button>
            </div>
            <form onSubmit={handleSubmit} className={styles.modalForm}>
              <div className={styles.formGrid}>
                <div className={styles.fg}><label className={styles.fl}>PO Number *</label><input required value={form.po_number} onChange={e => setForm(f => ({...f, po_number: e.target.value}))} className={styles.fi} placeholder="PO-2026-001" /></div>
                <div className={styles.fg}><label className={styles.fl}>Vendor *</label>
                  <select required value={form.vendor_id} onChange={e => setForm(f => ({...f, vendor_id: e.target.value}))} className={styles.fi}>
                    <option value="">Select Vendor...</option>
                    {vendors.map(v => <option key={v.id} value={v.id}>{v.name}</option>)}
                  </select>
                </div>
              </div>
              <div className={styles.formGrid}>
                <div className={styles.fg}><label className={styles.fl}>Charge to Project</label>
                  <select value={form.project_id} onChange={e => setForm(f => ({...f, project_id: e.target.value}))} className={styles.fi}>
                    <option value="">None (Overhead)</option>
                    {projects.map(p => <option key={p.id} value={p.id}>{p.name}</option>)}
                  </select>
                </div>
                <div className={styles.fg}><label className={styles.fl}>Status</label>
                  <select value={form.status} onChange={e => setForm(f => ({...f, status: e.target.value}))} className={styles.fi} disabled={form.status === 'Paid'}>
                    <option value="Draft">Draft</option>
                    <option value="Pending Approval">Pending Approval</option>
                    <option value="Approved">Approved</option>
                    <option value="Ordered">Ordered</option>
                    <option value="Partially Received">Partially Received</option>
                    <option value="Received">Received</option>
                    <option value="Paid">Paid</option>
                    <option value="Cancelled">Cancelled</option>
                  </select>
                </div>
              </div>
              <div className={styles.formGrid}>
                <div className={styles.fg}><label className={styles.fl}>Order Date *</label><input type="date" required value={form.order_date} onChange={e => setForm(f => ({...f, order_date: e.target.value}))} className={styles.fi} /></div>
                <div className={styles.fg}><label className={styles.fl}>Expected Delivery</label><input type="date" value={form.expected_delivery} onChange={e => setForm(f => ({...f, expected_delivery: e.target.value}))} className={styles.fi} /></div>
              </div>

              <div style={{ marginTop: '0.5rem', borderTop: '1px solid rgba(255,255,255,0.08)', paddingTop: '0.75rem' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.75rem' }}>
                  <label className={styles.fl}>Line Items ({lineItems.length})</label>
                  <button
                    type="button"
                    onClick={() => setLineItems(prev => [...prev, { description: '', quantity: 1, unit_price: 0 }])}
                    style={{ background: 'rgba(99,102,241,0.2)', border: '1px solid rgba(99,102,241,0.4)', color: '#a5b4fc', borderRadius: '6px', padding: '4px 10px', fontSize: '0.75rem', cursor: 'pointer', fontWeight: 600 }}
                  >
                    + Add Item
                  </button>
                </div>
                {lineItems.map((item, idx) => (
                  <div key={idx} style={{ display: 'grid', gridTemplateColumns: '2fr 1fr 1.2fr 1.5fr auto', gap: '8px', marginBottom: '8px', alignItems: 'center' }}>
                    <input
                      placeholder="Item Description"
                      required
                      value={item.description}
                      onChange={e => updateLineItem(idx, 'description', e.target.value)}
                      className={styles.fi}
                      style={{ padding: '6px 8px' }}
                    />
                    <input
                      type="number"
                      min="0.01"
                      step="any"
                      required
                      placeholder="Qty"
                      value={item.quantity}
                      onChange={e => updateLineItem(idx, 'quantity', Number(e.target.value))}
                      className={styles.fi}
                      style={{ padding: '6px 8px' }}
                    />
                    <input
                      type="number"
                      min="0"
                      step="0.01"
                      required
                      placeholder="Unit Price"
                      value={item.unit_price}
                      onChange={e => updateLineItem(idx, 'unit_price', Number(e.target.value))}
                      className={styles.fi}
                      style={{ padding: '6px 8px' }}
                    />
                    <span style={{ fontSize: '0.85rem', color: '#10b981', fontWeight: 600 }}>
                      INR {((Number(item.quantity) || 0) * (Number(item.unit_price) || 0)).toLocaleString('en-IN', {minimumFractionDigits:2})}
                    </span>
                    <button
                      type="button"
                      onClick={() => removeLineItem(idx)}
                      style={{ background: 'transparent', border: 'none', color: '#ef4444', cursor: 'pointer', fontSize: '1rem', padding: '2px 6px' }}
                      title="Remove item"
                    >
                      ✕
                    </button>
                  </div>
                ))}
              </div>

              <div style={{ marginTop: '1rem', borderTop: '1px solid rgba(255,255,255,0.08)', paddingTop: '1rem', display: 'flex', gap: '20px', justifyContent: 'flex-end' }}>
                <div style={{ width: '250px' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '8px' }}>
                    <span style={{ color: '#94a3b8', fontSize: '14px' }}>Subtotal:</span>
                    <span style={{ color: '#f8fafc', fontWeight: 600 }}>{subtotal.toLocaleString('en-IN', {minimumFractionDigits:2})}</span>
                  </div>
                  <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '8px', alignItems: 'center' }}>
                    <span style={{ color: '#94a3b8', fontSize: '14px' }}>Discount:</span>
                    <input type="number" min="0" step="0.01" value={form.discount_amount} onChange={e => setForm(f => ({...f, discount_amount: Number(e.target.value)}))} className={styles.fi} style={{ width: '100px', padding: '4px', textAlign: 'right' }} />
                  </div>
                  <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '8px', alignItems: 'center' }}>
                    <span style={{ color: '#94a3b8', fontSize: '14px' }}>Freight:</span>
                    <input type="number" min="0" step="0.01" value={form.freight_amount} onChange={e => setForm(f => ({...f, freight_amount: Number(e.target.value)}))} className={styles.fi} style={{ width: '100px', padding: '4px', textAlign: 'right' }} />
                  </div>
                  <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '8px', alignItems: 'center' }}>
                    <span style={{ color: '#94a3b8', fontSize: '14px' }}>Tax:</span>
                    <input type="number" min="0" step="0.01" value={form.tax_amount} onChange={e => setForm(f => ({...f, tax_amount: Number(e.target.value)}))} className={styles.fi} style={{ width: '100px', padding: '4px', textAlign: 'right' }} />
                  </div>
                  <div style={{ display: 'flex', justifyContent: 'space-between', marginTop: '12px', borderTop: '1px solid rgba(255,255,255,0.1)', paddingTop: '12px' }}>
                    <span style={{ color: '#cbd5e1', fontWeight: 'bold' }}>Total (INR):</span>
                    <span style={{ color: '#10b981', fontWeight: 'bold', fontSize: '18px' }}>{computedTotal.toLocaleString('en-IN', {minimumFractionDigits:2})}</span>
                  </div>
                </div>
              </div>

              <div className={styles.modalFooter} style={{ marginTop: '20px' }}>
                <button type="button" onClick={() => setShowModal(false)} className={styles.cancelBtn}>Cancel</button>
                <button type="submit" disabled={saving} className={styles.submitBtn}>{saving ? 'Saving...' : (editingId ? 'Save Changes' : 'Create PO')}</button>
              </div>
            </form>
          </div>
        </div>
      )}
      {previewPO && (() => {
        const v = vendors.find(v => v.id === previewPO.vendor_id);
        const p = projects.find(p => p.id === previewPO.project_id);
        const sub = (previewPO.line_items || []).reduce((acc, item) => acc + (Number(item.quantity||0) * Number(item.unit_price||0)), 0);
        
        return (
          <div className={styles.overlay} onClick={() => setPreviewPO(null)}>
            <div className={styles.modal} onClick={e => e.stopPropagation()} style={{ maxWidth: '850px', background: '#fff', color: '#111', padding: '0' }}>
              
              {/* Toolbar */}
              <div style={{ background: '#1e293b', padding: '12px 24px', display: 'flex', justifyContent: 'space-between', alignItems: 'center', borderTopLeftRadius: '12px', borderTopRightRadius: '12px' }}>
                <h3 style={{ margin: 0, color: '#fff', fontSize: '16px' }}>PO Preview - {previewPO.po_number}</h3>
                <div style={{ display: 'flex', gap: '10px' }}>
                  {previewPO.status !== 'Paid' && <button onClick={() => { setPreviewPO(null); openModal(previewPO); }} style={{ background: '#6366f1', color: 'white', border: 'none', padding: '6px 12px', borderRadius: '4px', cursor: 'pointer', fontWeight: 'bold' }}>Edit PO</button>}
                  <button onClick={() => handlePrint(previewPO)} style={{ background: '#10b981', color: 'white', border: 'none', padding: '6px 12px', borderRadius: '4px', cursor: 'pointer', fontWeight: 'bold' }}>Print / PDF</button>
                  <button onClick={() => setPreviewPO(null)} style={{ background: 'transparent', color: '#94a3b8', border: '1px solid #475569', padding: '6px 12px', borderRadius: '4px', cursor: 'pointer' }}>Close</button>
                </div>
              </div>

              {/* Document Body */}
              <div style={{ padding: '40px', maxHeight: '75vh', overflowY: 'auto' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '40px' }}>
                  <div style={{ color: '#444', fontSize: '14px' }}>
                    <h1 style={{ margin: '0 0 5px 0', fontSize: '28px', color: '#111' }}>PURCHASE ORDER</h1>
                    <strong style={{ color: '#000' }}>{companySettings?.companyName || 'Company Name'}</strong><br/>
                    {companySettings?.address || 'Company Address'}<br/>
                    Registration: {companySettings?.registrationNumber || 'N/A'}
                  </div>
                  <div style={{ textAlign: 'right', fontSize: '14px', color: '#333' }}>
                    <span style={{ display: 'inline-block', padding: '4px 8px', borderRadius: '4px', background: '#eee', fontWeight: 'bold', marginBottom: '10px' }}>{previewPO.status}</span>
                    <p style={{ margin: '4px 0' }}><strong>PO Number:</strong> {previewPO.po_number}</p>
                    <p style={{ margin: '4px 0' }}><strong>Date:</strong> {previewPO.order_date}</p>
                    <p style={{ margin: '4px 0' }}><strong>Expected Delivery:</strong> {previewPO.expected_delivery || 'N/A'}</p>
                    <p style={{ margin: '4px 0' }}><strong>Vendor:</strong> {v?.name || 'N/A'}</p>
                    <p style={{ margin: '4px 0' }}><strong>Project:</strong> {p?.name || 'N/A'}</p>
                  </div>
                </div>

                <table style={{ width: '100%', borderCollapse: 'collapse', marginBottom: '30px', fontSize: '14px' }}>
                  <thead>
                    <tr>
                      <th style={{ background: '#f8f9fa', borderBottom: '2px solid #ddd', padding: '12px 8px', textAlign: 'left' }}>Description</th>
                      <th style={{ background: '#f8f9fa', borderBottom: '2px solid #ddd', padding: '12px 8px', textAlign: 'right' }}>Qty</th>
                      <th style={{ background: '#f8f9fa', borderBottom: '2px solid #ddd', padding: '12px 8px', textAlign: 'right' }}>Unit Price (INR)</th>
                      <th style={{ background: '#f8f9fa', borderBottom: '2px solid #ddd', padding: '12px 8px', textAlign: 'right' }}>Amount (INR)</th>
                    </tr>
                  </thead>
                  <tbody>
                    {(previewPO.line_items || []).map((item, idx) => (
                      <tr key={idx}>
                        <td style={{ padding: '12px 8px', borderBottom: '1px solid #ddd' }}>{item.description}</td>
                        <td style={{ padding: '12px 8px', borderBottom: '1px solid #ddd', textAlign: 'right' }}>{item.quantity}</td>
                        <td style={{ padding: '12px 8px', borderBottom: '1px solid #ddd', textAlign: 'right' }}>{Number(item.unit_price).toLocaleString('en-IN', {minimumFractionDigits:2})}</td>
                        <td style={{ padding: '12px 8px', borderBottom: '1px solid #ddd', textAlign: 'right' }}>{(Number(item.quantity) * Number(item.unit_price)).toLocaleString('en-IN', {minimumFractionDigits:2})}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>

                <div style={{ width: '300px', float: 'right', marginTop: '20px', fontSize: '14px' }}>
                  <table style={{ width: '100%' }}>
                    <tbody>
                      <tr>
                        <th style={{ padding: '8px', textAlign: 'left', borderBottom: '1px solid #eee' }}>Subtotal</th>
                        <td style={{ padding: '8px', textAlign: 'right', borderBottom: '1px solid #eee' }}>{sub.toLocaleString('en-IN', {minimumFractionDigits:2})}</td>
                      </tr>
                      {previewPO.discount_amount ? <tr><th style={{ padding: '8px', textAlign: 'left', borderBottom: '1px solid #eee' }}>Discount</th><td style={{ padding: '8px', textAlign: 'right', borderBottom: '1px solid #eee' }}>- {Number(previewPO.discount_amount).toLocaleString('en-IN', {minimumFractionDigits:2})}</td></tr> : null}
                      {previewPO.freight_amount ? <tr><th style={{ padding: '8px', textAlign: 'left', borderBottom: '1px solid #eee' }}>Freight</th><td style={{ padding: '8px', textAlign: 'right', borderBottom: '1px solid #eee' }}>{Number(previewPO.freight_amount).toLocaleString('en-IN', {minimumFractionDigits:2})}</td></tr> : null}
                      {previewPO.tax_amount ? <tr><th style={{ padding: '8px', textAlign: 'left', borderBottom: '1px solid #eee' }}>Tax</th><td style={{ padding: '8px', textAlign: 'right', borderBottom: '1px solid #eee' }}>{Number(previewPO.tax_amount).toLocaleString('en-IN', {minimumFractionDigits:2})}</td></tr> : null}
                      <tr>
                        <th style={{ padding: '8px', textAlign: 'left', fontSize: '18px', borderTop: '2px solid #333' }}>Total (INR)</th>
                        <td style={{ padding: '8px', textAlign: 'right', fontSize: '18px', borderTop: '2px solid #333', fontWeight: 'bold', color: '#10b981' }}>{Number(previewPO.total_amount).toLocaleString('en-IN', {minimumFractionDigits:2})}</td>
                      </tr>
                    </tbody>
                  </table>
                </div>
                <div style={{ clear: 'both' }}></div>
              </div>
            </div>
          </div>
        );
      })()}
    </div>
  );
}