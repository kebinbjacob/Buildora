'use client';

import { useState, useEffect } from 'react';
import { getApprovalWorkflows, saveApprovalWorkflows, ApprovalModule, ApprovalWorkflowStep, ApproverType } from '@/lib/services/approvalService';
import { getJobRoles, JobRole } from '@/lib/services/hierarchyService';
import { getEmployees, Employee } from '@/lib/services/employeeService';
import { ApprovalRulesPanel } from '@/components/settings/ApprovalRulesPanel';
import styles from '../hierarchy/hierarchy.module.css';

export default function ApprovalsConfigPage() {
  const [activeModule, setActiveModule] = useState<ApprovalModule>('LEAVE');
  const [steps, setSteps] = useState<ApprovalWorkflowStep[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  // References
  const [roles, setRoles] = useState<JobRole[]>([]);
  const [employees, setEmployees] = useState<Employee[]>([]);

  useEffect(() => {
    loadData();
  }, [activeModule]);

  async function loadData() {
    setLoading(true);
    try {
      const [stepsRes, rolesRes, empRes] = await Promise.allSettled([
        getApprovalWorkflows(activeModule),
        getJobRoles(),
        getEmployees(),
      ]);
      if (stepsRes.status === 'fulfilled') setSteps(stepsRes.value);
      else console.warn('Approval workflows load warning:', stepsRes.reason);

      if (rolesRes.status === 'fulfilled') setRoles(rolesRes.value);
      else console.warn('Job roles load warning:', rolesRes.reason);

      if (empRes.status === 'fulfilled' && Array.isArray(empRes.value)) {
        setEmployees(empRes.value);
      } else if (empRes.status === 'rejected') {
        console.warn('Employees load warning:', empRes.reason);
      }
    } finally {
      setLoading(false);
    }
  }

  const handleAddStep = () => {
    setSteps([...steps, {
      module: activeModule,
      step_order: steps.length + 1,
      approver_type: 'DIRECT_MANAGER',
      approver_value: ''
    }]);
  };

  const handleRemoveStep = (index: number) => {
    const newSteps = [...steps];
    newSteps.splice(index, 1);
    setSteps(newSteps);
  };

  const updateStep = (index: number, field: keyof ApprovalWorkflowStep, value: string) => {
    const newSteps = [...steps];
    newSteps[index] = { ...newSteps[index], [field]: value };
    // Reset value if type changes
    if (field === 'approver_type') {
      newSteps[index].approver_value = '';
    }
    setSteps(newSteps);
  };

  const handleSave = async () => {
    setSaving(true);
    try {
      // Clean up values
      const cleanSteps = steps.map(s => ({
        ...s,
        approver_value: (s.approver_type === 'DIRECT_MANAGER' || s.approver_type === 'PROJECT_MANAGER') ? null : s.approver_value
      }));
      await saveApprovalWorkflows(activeModule, cleanSteps);
      alert('Approval workflow saved successfully!');
      loadData();
    } catch (e: any) {
      alert('Failed to save workflow: ' + e.message);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className={styles.container}>
      <header className={styles.header}>
        <div>
          <h1 className={styles.title}>Approval Workflows Engine</h1>
          <p className={styles.subtitle}>Super Admin control center for dynamic approval routing.</p>
        </div>
      </header>

      <div style={{ display: 'flex', gap: '20px', marginBottom: '20px' }}>
        {['LEAVE', 'PROCUREMENT', 'EXPENSE'].map((mod) => (
          <button
            key={mod}
            onClick={() => setActiveModule(mod as ApprovalModule)}
            style={{
              padding: '10px 20px',
              borderRadius: '8px',
              border: 'none',
              background: activeModule === mod ? '#6366f1' : 'rgba(255,255,255,0.05)',
              color: activeModule === mod ? '#fff' : '#cbd5e1',
              cursor: 'pointer',
              fontWeight: 'bold'
            }}
          >
            {mod} Approvals
          </button>
        ))}
      </div>

      <div className={styles.section}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '20px' }}>
          <h2 className={styles.sectionTitle}>{activeModule} Routing Steps</h2>
          <button className={styles.primaryBtn} onClick={handleAddStep}>+ Add Step</button>
        </div>

        {loading ? (
          <p style={{ color: '#94a3b8' }}>Loading configuration...</p>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '15px' }}>
            {steps.length === 0 ? (
              <div style={{ padding: '20px', background: 'rgba(255,255,255,0.02)', borderRadius: '8px', border: '1px dashed rgba(255,255,255,0.1)', color: '#94a3b8' }}>
                No approval steps defined. This module currently allows any standard Admin/HR to approve directly.
              </div>
            ) : (
              steps.map((step, idx) => (
                <div key={idx} style={{ display: 'flex', gap: '15px', alignItems: 'center', background: 'rgba(255,255,255,0.03)', padding: '15px', borderRadius: '8px', border: '1px solid rgba(255,255,255,0.08)' }}>
                  <div style={{ background: '#1e293b', width: '32px', height: '32px', borderRadius: '50%', display: 'flex', alignItems: 'center', justifyContent: 'center', fontWeight: 'bold', color: '#94a3b8' }}>
                    {idx + 1}
                  </div>
                  
                  <div style={{ flex: 1 }}>
                    <label style={{ display: 'block', fontSize: '12px', color: '#94a3b8', marginBottom: '5px' }}>Approver Type</label>
                    <select 
                      value={step.approver_type} 
                      onChange={e => updateStep(idx, 'approver_type', e.target.value)}
                      style={{ padding: '10px', borderRadius: '6px', background: 'rgba(0,0,0,0.2)', color: '#fff', border: '1px solid rgba(255,255,255,0.1)', width: '100%' }}
                    >
                      <option value="DIRECT_MANAGER">Employee's Direct Manager</option>
                      <option value="PROJECT_MANAGER">Assigned Project Manager</option>
                      <option value="ROLE">Specific Job Role</option>
                      <option value="USER">Specific User (Super Override)</option>
                    </select>
                  </div>

                  {step.approver_type === 'ROLE' && (
                    <div style={{ flex: 1 }}>
                      <label style={{ display: 'block', fontSize: '12px', color: '#94a3b8', marginBottom: '5px' }}>Required Role</label>
                      <select 
                        value={step.approver_value || ''} 
                        onChange={e => updateStep(idx, 'approver_value', e.target.value)}
                        style={{ padding: '10px', borderRadius: '6px', background: 'rgba(0,0,0,0.2)', color: '#fff', border: '1px solid rgba(255,255,255,0.1)', width: '100%' }}
                      >
                        <option value="">Select a Role...</option>
                        {roles.map(r => (
                          <option key={r.id} value={r.name}>{r.name}</option>
                        ))}
                      </select>
                    </div>
                  )}

                  {step.approver_type === 'USER' && (
                    <div style={{ flex: 1 }}>
                      <label style={{ display: 'block', fontSize: '12px', color: '#94a3b8', marginBottom: '5px' }}>Required User</label>
                      <select 
                        value={step.approver_value || ''} 
                        onChange={e => updateStep(idx, 'approver_value', e.target.value)}
                        style={{ padding: '10px', borderRadius: '6px', background: 'rgba(0,0,0,0.2)', color: '#fff', border: '1px solid rgba(255,255,255,0.1)', width: '100%' }}
                      >
                        <option value="">Select an Employee...</option>
                        {employees.map(e => (
                          <option key={e.id} value={e.id}>{e.name} ({e.role})</option>
                        ))}
                      </select>
                    </div>
                  )}

                  {(step.approver_type === 'DIRECT_MANAGER' || step.approver_type === 'PROJECT_MANAGER') && (
                    <div style={{ flex: 1, padding: '10px', color: '#10b981', fontSize: '14px', background: 'rgba(16, 185, 129, 0.1)', borderRadius: '6px', marginTop: '18px' }}>
                      Dynamically maps to the request owner's profile.
                    </div>
                  )}

                  <button 
                    onClick={() => handleRemoveStep(idx)}
                    style={{ background: 'transparent', border: 'none', color: '#ef4444', fontSize: '20px', cursor: 'pointer', marginTop: '18px', padding: '0 10px' }}
                    title="Remove Step"
                  >
                    ?
                  </button>

                </div>
              ))
            )}

            {steps.length > 0 && (
              <div style={{ marginTop: '20px', display: 'flex', justifyContent: 'flex-end' }}>
                <button 
                  className={styles.submitBtn} 
                  onClick={handleSave} 
                  disabled={saving}
                  style={{ background: '#10b981', color: 'white', padding: '12px 24px', fontSize: '16px', fontWeight: 'bold', border: 'none', borderRadius: '8px', cursor: 'pointer' }}
                >
                  {saving ? 'Saving Rules...' : 'Save Configuration'}
                </button>
              </div>
            )}
          </div>
        )}
      </div>

      <ApprovalRulesPanel />
    </div>
  );
}
