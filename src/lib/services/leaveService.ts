import { supabase } from '@/lib/supabase/client';
import { getApprovalWorkflows } from './approvalService';

export interface LeaveRequest {
  id?: string;
  employee_id: string;
  leave_type: string;
  start_date: string;
  end_date: string;
  status?: string;
  reason?: string;
  approved_by?: string | null;
  created_at?: string;
  current_approval_step?: number;
  // Joined field from employees table
  employees?: { name: string; role: string; department: string; manager_id?: string | null } | null;
}

export async function getLeaveRequests(): Promise<LeaveRequest[]> {
  const { data, error } = await supabase
    .from('leave_requests')
    .select('*, employees:employees!leave_requests_employee_id_fkey(name, role, department, manager_id)')
    .order('created_at', { ascending: false });

  if (error) {
    console.error('Error fetching leave requests:', error);
    throw error;
  }
  return data || [];
}

export async function createLeaveRequest(leaveData: Partial<LeaveRequest>): Promise<LeaveRequest> {
  const { data, error } = await supabase
    .from('leave_requests')
    .insert([{ ...leaveData, current_approval_step: 1 }])
    .select()
    .single();

  if (error) {
    console.error('Error creating leave request:', error);
    throw error;
  }
  return data;
}

export async function updateLeaveStatus(id: string, status: 'Approved' | 'Rejected', currentStep: number = 1): Promise<void> {
  // If rejected, it's final. If Approved, check if it's the final step.
  let newStatus: string = status;
  let nextStep = currentStep;

  if (status === 'Approved') {
    const workflows = await getApprovalWorkflows('LEAVE');
    if (workflows.length > 0 && currentStep < workflows.length) {
      newStatus = 'Pending';
      nextStep = currentStep + 1;
    }
  }

  const { error } = await supabase
    .from('leave_requests')
    .update({ status: newStatus, current_approval_step: nextStep })
    .eq('id', id);

  if (error) {
    console.error('Error updating leave status:', error);
    throw error;
  }
}

export async function getEmployees() {
  const { data, error } = await supabase
    .from('employees')
    .select('id, name, role, department')
    .eq('status', 'Active')
    .order('name');

  if (error) {
    console.error('Error fetching employees:', error);
    throw error;
  }
  return data || [];
}

export async function deleteLeaveRequest(id: string): Promise<void> {
  const { error } = await supabase.from('leave_requests').delete().eq('id', id);
  if (error) {
    console.error('Error deleting leave request:', error);
    throw error;
  }
}
