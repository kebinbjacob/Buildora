'use client';

import React, { useEffect, useState, useCallback } from 'react';
import { Card } from '@/components/Card';
import { StatusBadge } from '@/components/ui/StatusBadge';
import { supabase } from '@/lib/supabase/client';
import { formatINR } from '@/lib/utils/currency';

interface ApprovalRuleRow {
  id: string;
  doc_type: 'PR' | 'PO' | 'PAYMENT' | 'VARIATION';
  min_amount: number;
  max_amount: number | null;
  approver_roles: string[];
  overrun_escalate: boolean;
  emergency_hours: number | null;
  is_active: boolean;
}

export function ApprovalRulesPanel() {
  const [rules, setRules] = useState<ApprovalRuleRow[]>([]);
  const [msg, setMsg] = useState<string>('');
  const [savingId, setSavingId] = useState<string | null>(null);

  const loadRules = useCallback(async () => {
    const { data, error } = await supabase
      .from('approval_rules')
      .select('id, doc_type, min_amount, max_amount, approver_roles, overrun_escalate, emergency_hours, is_active')
      .order('doc_type', { ascending: true })
      .order('min_amount', { ascending: true });
    if (error) {
      setMsg(`Error loading approval rules: ${error.message}`);
      return;
    }
    setRules((data || []) as ApprovalRuleRow[]);
  }, []);

  useEffect(() => {
    loadRules();
  }, [loadRules]);

  const handleRolesChange = (id: string, value: string) => {
    const parsed = value
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);
    setRules((prev) => prev.map((r) => (r.id === id ? { ...r, approver_roles: parsed } : r)));
  };

  const handleSaveRule = async (rule: ApprovalRuleRow) => {
    setSavingId(rule.id);
    setMsg('');
    const { error } = await supabase
      .from('approval_rules')
      .update({
        approver_roles: rule.approver_roles,
        overrun_escalate: rule.overrun_escalate,
        emergency_hours: rule.emergency_hours,
        is_active: rule.is_active,
      })
      .eq('id', rule.id);
    setSavingId(null);
    if (error) {
      setMsg(`Save failed: ${error.message}`);
      return;
    }
    setMsg(`Saved ${rule.doc_type} rule (${formatINR(rule.min_amount)} – ${rule.max_amount ? formatINR(rule.max_amount) : 'Above'}). Logged to audit_log.`);
    await loadRules();
  };

  return (
    <div style={{ marginTop: '28px' }}>
      <Card title="INR Commercial Approval Thresholds (Audited)">
        <p style={{ fontSize: '0.85rem', color: 'var(--text-secondary)', marginBottom: '12px' }}>
          Editable by Super Admin / Admin only. Every change is automatically recorded in the append-only <code>audit_log</code>.
        </p>
        {msg && (
          <p style={{ fontSize: '0.82rem', color: 'var(--accent-primary)', marginBottom: '12px' }}>
            {msg}
          </p>
        )}
        <div style={{ overflowX: 'auto' }}>
          <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.84rem' }}>
            <thead>
              <tr style={{ textAlign: 'left', borderBottom: '1px solid var(--border-light)', color: 'var(--text-secondary)' }}>
                <th style={{ padding: '10px 12px' }}>Doc Type</th>
                <th style={{ padding: '10px 12px' }}>Range (INR)</th>
                <th style={{ padding: '10px 12px' }}>Approver Roles (comma-separated)</th>
                <th style={{ padding: '10px 12px' }}>Overrun Escalate</th>
                <th style={{ padding: '10px 12px' }}>Status</th>
                <th style={{ padding: '10px 12px' }}>Action</th>
              </tr>
            </thead>
            <tbody>
              {rules.length === 0 ? (
                <tr>
                  <td colSpan={6} style={{ padding: '20px', textAlign: 'center', color: 'var(--text-muted)' }}>
                    No approval rules found. Run 20261220000001_erp_engine_hardening.sql in Supabase first.
                  </td>
                </tr>
              ) : (
                rules.map((r) => (
                  <tr key={r.id} style={{ borderBottom: '1px solid var(--border-subtle)' }}>
                    <td style={{ padding: '10px 12px', fontWeight: 600 }}>{r.doc_type}</td>
                    <td style={{ padding: '10px 12px', fontVariantNumeric: 'tabular-nums' }}>
                      {formatINR(Number(r.min_amount))} – {r.max_amount ? formatINR(Number(r.max_amount)) : 'Above'}
                    </td>
                    <td style={{ padding: '10px 12px' }}>
                      <input
                        type="text"
                        value={r.approver_roles.join(', ')}
                        onChange={(e) => handleRolesChange(r.id, e.target.value)}
                        style={{
                          width: '100%',
                          minWidth: '180px',
                          background: 'var(--bg-primary)',
                          border: '1px solid var(--border-light)',
                          borderRadius: '6px',
                          padding: '6px 10px',
                          color: 'var(--text-primary)',
                        }}
                      />
                    </td>
                    <td style={{ padding: '10px 12px' }}>
                      <input
                        type="checkbox"
                        checked={r.overrun_escalate}
                        onChange={(e) =>
                          setRules((prev) =>
                            prev.map((x) => (x.id === r.id ? { ...x, overrun_escalate: e.target.checked } : x))
                          )
                        }
                      />
                    </td>
                    <td style={{ padding: '10px 12px' }}>
                      <StatusBadge status={r.is_active ? 'active' : 'inactive'} variant={r.is_active ? 'success' : 'neutral'} />
                    </td>
                    <td style={{ padding: '10px 12px' }}>
                      <button
                        type="button"
                        onClick={() => handleSaveRule(r)}
                        disabled={savingId === r.id}
                        style={{
                          background: 'var(--accent-gradient)',
                          color: 'var(--accent-ink)',
                          border: 'none',
                          borderRadius: '6px',
                          padding: '6px 12px',
                          fontWeight: 700,
                          fontSize: '0.78rem',
                          cursor: 'pointer',
                        }}
                      >
                        {savingId === r.id ? 'Saving...' : 'Save'}
                      </button>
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
