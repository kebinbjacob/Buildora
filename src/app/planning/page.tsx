'use client';

import React, { useState, useEffect } from 'react';
import { Card } from '@/components/Card';
import { Table } from '@/components/Table';
import { supabase } from '@/lib/supabase/client';
import styles from '../employees/page.module.css';

export default function PlanningPage() {
  const [projects, setProjects] = useState<Array<{ id: string; name: string }>>([]);
  const [projectId, setProjectId] = useState('');
  const [milestones, setMilestones] = useState<Array<Record<string, unknown>>>([]);
  const [ncrs, setNcrs] = useState<Array<Record<string, unknown>>>([]);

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
      .from('project_milestones')
      .select('title, target_date, actual_date, status')
      .eq('project_id', projectId)
      .then(({ data }) => setMilestones((data || []) as Array<Record<string, unknown>>));
    supabase
      .from('ncr_reports')
      .select('ncr_number, description, severity, status')
      .eq('project_id', projectId)
      .then(({ data }) => setNcrs((data || []) as Array<Record<string, unknown>>));
  }, [projectId]);

  return (
    <div className={styles.container}>
      <header className={styles.header}>
        <div>
          <h1>Planning &amp; Quality (NCR)</h1>
          <p className={styles.subtitle}>Project milestones, schedule baselines, and non-conformance reports.</p>
        </div>
        <select className={styles.selectInput} value={projectId} onChange={(e) => setProjectId(e.target.value)}>
          {projects.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
        </select>
      </header>

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(320px, 1fr))', gap: '20px' }}>
        <Card title="Project Milestones">
          <Table
            columns={[
              { header: 'Milestone', accessor: 'title' },
              { header: 'Target Date', accessor: 'target_date' },
              { header: 'Status', accessor: 'status' },
            ]}
            data={milestones}
          />
        </Card>
        <Card title="Quality NCR Reports">
          <Table
            columns={[
              { header: 'NCR #', accessor: 'ncr_number' },
              { header: 'Description', accessor: 'description' },
              { header: 'Severity', accessor: 'severity' },
              { header: 'Status', accessor: 'status' },
            ]}
            data={ncrs}
          />
        </Card>
      </div>
    </div>
  );
}
