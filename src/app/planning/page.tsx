'use client';

import React, { useState, useEffect, useCallback } from 'react';
import { CalendarRange, AlertTriangle, ClipboardCheck, Plus } from 'lucide-react';
import { Card } from '@/components/Card';
import { PageHeader } from '@/components/ui/PageHeader';
import { KpiCard } from '@/components/ui/KpiCard';
import { StatusBadge } from '@/components/ui/StatusBadge';
import { supabase } from '@/lib/supabase/client';
import styles from '../billing/page.module.css';

interface MilestoneRow {
  id: string;
  title: string;
  target_date: string;
  actual_date: string | null;
  status: string;
}

interface NcrRow {
  id: string;
  ncr_number: string;
  description: string;
  severity: string;
  status: string;
}

interface SnagRow {
  id: string;
  location: string;
  description: string;
  status: string;
}

export default function PlanningPage() {
  const [projects, setProjects] = useState<Array<{ id: string; name: string }>>([]);
  const [projectId, setProjectId] = useState('');
  const [milestones, setMilestones] = useState<MilestoneRow[]>([]);
  const [ncrs, setNcrs] = useState<NcrRow[]>([]);
  const [snags, setSnags] = useState<SnagRow[]>([]);
  const [statusMsg, setStatusMsg] = useState<{ text: string; tone: 'success' | 'error' } | null>(null);

  const [mForm, setMForm] = useState({ title: '', target_date: new Date().toISOString().slice(0, 10) });
  const [ncrForm, setNcrForm] = useState({ ncr_number: `NCR-${new Date().getFullYear()}-001`, description: '', severity: 'medium' });
  const [snagForm, setSnagForm] = useState({ location: '', description: '' });

  useEffect(() => {
    supabase.from('projects').select('id, name').then(({ data }) => {
      const list = (data || []) as Array<{ id: string; name: string }>;
      setProjects(list);
      if (list.length > 0) setProjectId(list[0].id);
    });
  }, []);

  const loadData = useCallback(async (pid: string) => {
    if (!pid) return;
    const [mRes, nRes, sRes] = await Promise.allSettled([
      supabase.from('project_milestones').select('id, title, target_date, actual_date, status').eq('project_id', pid).order('target_date', { ascending: true }),
      supabase.from('ncr_reports').select('id, ncr_number, description, severity, status').eq('project_id', pid).order('created_at', { ascending: false }),
      supabase.from('snag_items').select('id, location, description, status').eq('project_id', pid).order('created_at', { ascending: false }),
    ]);
    if (mRes.status === 'fulfilled' && mRes.value.data) setMilestones(mRes.value.data as MilestoneRow[]);
    if (nRes.status === 'fulfilled' && nRes.value.data) setNcrs(nRes.value.data as NcrRow[]);
    if (sRes.status === 'fulfilled' && sRes.value.data) setSnags(sRes.value.data as SnagRow[]);
  }, []);

  useEffect(() => {
    if (projectId) loadData(projectId);
  }, [projectId, loadData]);

  const handleAddMilestone = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!projectId) return;
    const { data: authData } = await supabase.auth.getUser();
    const { error } = await supabase.from('project_milestones').insert({
      project_id: projectId,
      title: mForm.title.trim(),
      target_date: mForm.target_date,
      status: 'pending',
      created_by: authData.user?.id || null,
    });
    if (error) return setStatusMsg({ text: `Milestone error: ${error.message}`, tone: 'error' });
    setMForm({ ...mForm, title: '' });
    setStatusMsg({ text: 'Milestone added.', tone: 'success' });
    await loadData(projectId);
  };

  const handleAddNcr = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!projectId) return;
    const { data: authData } = await supabase.auth.getUser();
    const { error } = await supabase.from('ncr_reports').insert({
      project_id: projectId,
      ncr_number: ncrForm.ncr_number.trim(),
      description: ncrForm.description.trim(),
      severity: ncrForm.severity,
      status: 'open',
      created_by: authData.user?.id || null,
    });
    if (error) return setStatusMsg({ text: `NCR error: ${error.message}`, tone: 'error' });
    const nextNum = `NCR-${new Date().getFullYear()}-${String(ncrs.length + 2).padStart(3, '0')}`;
    setNcrForm({ ...ncrForm, ncr_number: nextNum, description: '' });
    setStatusMsg({ text: 'NCR logged.', tone: 'success' });
    await loadData(projectId);
  };

  const handleAddSnag = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!projectId) return;
    const { data: authData } = await supabase.auth.getUser();
    const { error } = await supabase.from('snag_items').insert({
      project_id: projectId,
      location: snagForm.location.trim(),
      description: snagForm.description.trim(),
      status: 'open',
      created_by: authData.user?.id || null,
    });
    if (error) return setStatusMsg({ text: `Snag error: ${error.message}`, tone: 'error' });
    setSnagForm({ location: '', description: '' });
    setStatusMsg({ text: 'Snag item added.', tone: 'success' });
    await loadData(projectId);
  };

  const updateRowStatus = async (table: 'project_milestones' | 'ncr_reports' | 'snag_items', id: string, status: string) => {
    const payload: Record<string, unknown> = { status };
    if (table === 'project_milestones' && status === 'achieved') {
      payload.actual_date = new Date().toISOString().slice(0, 10);
    }
    const { error } = await supabase.from(table).update(payload).eq('id', id);
    if (error) return setStatusMsg({ text: `Update failed: ${error.message}`, tone: 'error' });
    await loadData(projectId);
  };

  return (
    <div className={styles.container}>
      <PageHeader
        eyebrow="Site & Execution"
        title="Planning, Quality NCR & Snag List"
        subtitle="Track schedule milestones, non-conformance reports, and site snag closure."
        actions={
          <select className={styles.select} value={projectId} onChange={(e) => setProjectId(e.target.value)}>
            {projects.length === 0 && <option value="">No projects</option>}
            {projects.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
          </select>
        }
      />

      {statusMsg && (
        <div className={`${styles.statusBar} ${statusMsg.tone === 'error' ? styles.statusError : styles.statusSuccess}`}>
          {statusMsg.text}
        </div>
      )}

      <div className={styles.kpiGrid}>
        <KpiCard label="Milestones" value={milestones.length} meta={`${milestones.filter((m) => m.status === 'achieved').length} achieved`} icon={<CalendarRange size={16} />} />
        <KpiCard label="Open NCRs" value={ncrs.filter((n) => n.status !== 'closed').length} meta={`${ncrs.length} total logged`} tone={ncrs.some((n) => n.status !== 'closed') ? 'negative' : 'positive'} icon={<AlertTriangle size={16} />} />
        <KpiCard label="Open Snags" value={snags.filter((s) => s.status !== 'verified').length} meta={`${snags.length} total items`} icon={<ClipboardCheck size={16} />} />
      </div>

      <div className={styles.twoCol}>
        <Card title="Add Milestone">
          <form onSubmit={handleAddMilestone} className={styles.form}>
            <div className={styles.formGrid}>
              <div className={styles.field}>
                <label className={styles.label}>Title</label>
                <input className={styles.input} placeholder="Plinth Beam Complete" value={mForm.title} onChange={(e) => setMForm({ ...mForm, title: e.target.value })} required />
              </div>
              <div className={styles.field}>
                <label className={styles.label}>Target Date</label>
                <input className={styles.input} type="date" value={mForm.target_date} onChange={(e) => setMForm({ ...mForm, target_date: e.target.value })} required />
              </div>
            </div>
            <button type="submit" className={styles.primaryBtn}><Plus size={15} /> Add Milestone</button>
          </form>
        </Card>

        <Card title="Log Quality NCR">
          <form onSubmit={handleAddNcr} className={styles.form}>
            <div className={styles.formGrid}>
              <div className={styles.field}>
                <label className={styles.label}>NCR #</label>
                <input className={styles.input} value={ncrForm.ncr_number} onChange={(e) => setNcrForm({ ...ncrForm, ncr_number: e.target.value })} required />
              </div>
              <div className={styles.field}>
                <label className={styles.label}>Severity</label>
                <select className={styles.select} value={ncrForm.severity} onChange={(e) => setNcrForm({ ...ncrForm, severity: e.target.value })}>
                  <option value="low">Low</option>
                  <option value="medium">Medium</option>
                  <option value="high">High</option>
                  <option value="critical">Critical</option>
                </select>
              </div>
              <div className={styles.field}>
                <label className={styles.label}>Description</label>
                <input className={styles.input} placeholder="Honeycombing in column C4" value={ncrForm.description} onChange={(e) => setNcrForm({ ...ncrForm, description: e.target.value })} required />
              </div>
            </div>
            <button type="submit" className={styles.primaryBtn}><Plus size={15} /> Log NCR</button>
          </form>
        </Card>
      </div>

      <Card title="Add Snag Item">
        <form onSubmit={handleAddSnag} className={styles.form}>
          <div className={styles.formGrid}>
            <div className={styles.field}>
              <label className={styles.label}>Location</label>
              <input className={styles.input} placeholder="Tower A · 3rd Floor Corridor" value={snagForm.location} onChange={(e) => setSnagForm({ ...snagForm, location: e.target.value })} required />
            </div>
            <div className={styles.field}>
              <label className={styles.label}>Description</label>
              <input className={styles.input} placeholder="Plaster crack near electrical box" value={snagForm.description} onChange={(e) => setSnagForm({ ...snagForm, description: e.target.value })} required />
            </div>
          </div>
          <button type="submit" className={styles.primaryBtn}><Plus size={15} /> Add Snag</button>
        </form>
      </Card>

      <div className={styles.twoCol}>
        <Card title="Project Milestones">
          <div className={styles.tableWrap}>
            <table className={styles.table}>
              <thead>
                <tr><th>Milestone</th><th>Target</th><th>Status</th><th>Action</th></tr>
              </thead>
              <tbody>
                {milestones.length === 0 ? <tr><td colSpan={4} className={styles.emptyState}>No milestones yet.</td></tr> : milestones.map((m) => (
                  <tr key={m.id}>
                    <td><strong>{m.title}</strong></td>
                    <td>{new Date(m.target_date).toLocaleDateString('en-IN')}</td>
                    <td><StatusBadge status={m.status} /></td>
                    <td>
                      {m.status !== 'achieved' && <button type="button" className={styles.secondaryBtn} onClick={() => updateRowStatus('project_milestones', m.id, 'achieved')}>Achieved</button>}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>

        <Card title="Quality NCR Reports">
          <div className={styles.tableWrap}>
            <table className={styles.table}>
              <thead>
                <tr><th>NCR #</th><th>Description</th><th>Severity</th><th>Status</th><th>Action</th></tr>
              </thead>
              <tbody>
                {ncrs.length === 0 ? <tr><td colSpan={5} className={styles.emptyState}>No NCRs logged.</td></tr> : ncrs.map((n) => (
                  <tr key={n.id}>
                    <td><strong>{n.ncr_number}</strong></td>
                    <td>{n.description}</td>
                    <td><StatusBadge status={n.severity} /></td>
                    <td><StatusBadge status={n.status} /></td>
                    <td>
                      <div className={styles.actionsCell}>
                        {n.status === 'open' && <button type="button" className={styles.secondaryBtn} onClick={() => updateRowStatus('ncr_reports', n.id, 'in_progress')}>Start</button>}
                        {n.status !== 'closed' && <button type="button" className={styles.secondaryBtn} onClick={() => updateRowStatus('ncr_reports', n.id, 'closed')}>Close</button>}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      </div>

      <Card title="Snag List">
        <div className={styles.tableWrap}>
          <table className={styles.table}>
            <thead>
              <tr><th>Location</th><th>Description</th><th>Status</th><th>Action</th></tr>
            </thead>
            <tbody>
              {snags.length === 0 ? <tr><td colSpan={4} className={styles.emptyState}>No snag items yet.</td></tr> : snags.map((s) => (
                <tr key={s.id}>
                  <td><strong>{s.location}</strong></td>
                  <td>{s.description}</td>
                  <td><StatusBadge status={s.status} /></td>
                  <td>
                    <div className={styles.actionsCell}>
                      {s.status === 'open' && <button type="button" className={styles.secondaryBtn} onClick={() => updateRowStatus('snag_items', s.id, 'resolved')}>Resolve</button>}
                      {s.status === 'resolved' && <button type="button" className={styles.secondaryBtn} onClick={() => updateRowStatus('snag_items', s.id, 'verified')}>Verify</button>}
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
