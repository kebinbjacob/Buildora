'use client';

import { useState, useEffect } from 'react';
import { Card } from '@/components/Card';
import { PageHeader } from '@/components/ui/PageHeader';
import { getCompanySettings, saveCompanySettings } from '@/lib/services/settingsService';
import styles from '../../employees/page.module.css';

export default function Preferences() {
  const [timezone, setTimezone] = useState('Asia/Kolkata (IST, UTC+5:30)');
  const [currency, setCurrency] = useState('INR');
  const [saving, setSaving] = useState(false);
  const [statusMsg, setStatusMsg] = useState('');

  useEffect(() => {
    getCompanySettings()
      .then((s) => {
        if (s?.currency) setCurrency(s.currency);
      })
      .catch(() => {});
  }, []);

  const handleSave = async () => {
    setSaving(true);
    setStatusMsg('');
    try {
      await saveCompanySettings({ currency });
      setStatusMsg(`Preferences saved (${currency}, ${timezone}).`);
    } catch (err: unknown) {
      setStatusMsg(err instanceof Error ? err.message : 'Failed to save preferences.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className={styles.container}>
      <PageHeader
        eyebrow="Settings"
        title="Preferences"
        subtitle="System-wide localization and currency defaults."
        actions={
          <button type="button" className={styles.primaryButton} onClick={handleSave} disabled={saving}>
            {saving ? 'Saving...' : 'Save Settings'}
          </button>
        }
      />

      {statusMsg && (
        <p style={{ marginBottom: '14px', fontSize: '0.85rem', color: 'var(--accent-primary)' }}>{statusMsg}</p>
      )}

      <Card title="Localization">
        <div style={{ display: 'flex', flexDirection: 'column', gap: '16px', maxWidth: '420px' }}>
          <div>
            <label style={{ display: 'block', color: 'var(--text-secondary)', marginBottom: '6px', fontSize: '0.82rem' }}>
              Timezone
            </label>
            <select className={styles.selectInput} value={timezone} onChange={(e) => setTimezone(e.target.value)} style={{ width: '100%' }}>
              <option>Asia/Kolkata (IST, UTC+5:30)</option>
              <option>UTC - Standard</option>
            </select>
          </div>
          <div>
            <label style={{ display: 'block', color: 'var(--text-secondary)', marginBottom: '6px', fontSize: '0.82rem' }}>
              Currency
            </label>
            <select className={styles.selectInput} value={currency} onChange={(e) => setCurrency(e.target.value)} style={{ width: '100%' }}>
              <option value="INR">INR (₹)</option>
              <option value="USD">USD ($)</option>
              <option value="EUR">EUR (€)</option>
            </select>
          </div>
        </div>
      </Card>
    </div>
  );
}
