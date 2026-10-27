import { supabase } from '@/lib/supabase/client';

export type ApproverType = 'ROLE' | 'USER' | 'DIRECT_MANAGER' | 'PROJECT_MANAGER';
export type ApprovalModule = 'LEAVE' | 'PROCUREMENT' | 'EXPENSE';

export interface ApprovalWorkflowStep {
  id?: string;
  module: ApprovalModule;
  step_order: number;
  approver_type: ApproverType;
  approver_value?: string | null;
  created_at?: string;
}

export async function getApprovalWorkflows(moduleName: ApprovalModule): Promise<ApprovalWorkflowStep[]> {
  const { data, error } = await supabase
    .from('approval_workflows')
    .select('*')
    .eq('module', moduleName)
    .order('step_order', { ascending: true });

  if (error) {
    console.error('Error fetching approval workflows:', error);
    return [];
  }
  return data || [];
}

export async function saveApprovalWorkflows(moduleName: ApprovalModule, steps: ApprovalWorkflowStep[]): Promise<void> {
  // Clear existing steps for this module
  await supabase.from('approval_workflows').delete().eq('module', moduleName);

  if (steps.length > 0) {
    // Insert new steps
    const { error } = await supabase.from('approval_workflows').insert(
      steps.map((s, idx) => ({
        ...s,
        step_order: idx + 1, // enforce order
        module: moduleName
      }))
    );
    if (error) throw error;
  }
}

export function canUserApprove(
  currentUser: { id?: string; employee_id?: string; role?: string; employees?: { id?: string; role?: string; department?: string } | null } | null,
  step: ApprovalWorkflowStep | undefined,
  requestContext?: {
    employee_id?: string;
    manager_id?: string | null;
    project_manager_id?: string | null;
  }
): boolean {
  if (!currentUser) return false;

  // Super Admin can always approve / override
  if (currentUser.role === 'SUPER_ADMIN') return true;

  // If no specific step or workflow defined, default to ADMIN or HR_MANAGER
  if (!step) {
    return currentUser.role === 'ADMIN' || currentUser.role === 'HR_MANAGER';
  }

  const currentEmpId = currentUser.employee_id || currentUser.employees?.id || currentUser.id;
  const currentRole = currentUser.role || currentUser.employees?.role;

  switch (step.approver_type) {
    case 'USER':
      return step.approver_value === currentEmpId || step.approver_value === currentUser.id;

    case 'ROLE':
      return !!step.approver_value && currentRole?.toLowerCase() === step.approver_value.toLowerCase();

    case 'DIRECT_MANAGER':
      return !!requestContext?.manager_id && requestContext.manager_id === currentEmpId;

    case 'PROJECT_MANAGER':
      return !!requestContext?.project_manager_id && requestContext.project_manager_id === currentEmpId;

    default:
      return false;
  }
}

