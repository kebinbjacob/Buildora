import { supabase } from '@/lib/supabase/client';

export interface ThreeWayMatchResult {
  matched: boolean;
  poTotal: number;
  grnQtyTotal: number;
  poQtyTotal: number;
  billTotal: number;
  reasons: string[];
}

export function evaluateThreeWayMatch(
  poTotal: number,
  poQtyTotal: number,
  grnQtyTotal: number,
  billTotal: number
): ThreeWayMatchResult {
  const reasons: string[] = [];
  if (grnQtyTotal <= 0) reasons.push('No goods receipt (GRN) recorded');
  if (grnQtyTotal > poQtyTotal) reasons.push('GRN quantity exceeds PO quantity');
  if (billTotal > poTotal) reasons.push('Vendor bill total exceeds PO total');

  return {
    matched: reasons.length === 0,
    poTotal,
    grnQtyTotal,
    poQtyTotal,
    billTotal,
    reasons,
  };
}

const RATE_RESTRICTED_ROLES = new Set([
  'Site Engineer',
  'Storekeeper',
  'Viewer',
  'Field Staff',
]);

export function canViewRatesForRole(role?: string | null): boolean {
  if (!role) return false;
  return !RATE_RESTRICTED_ROLES.has(role);
}

export function maskRatesIfUnauthorized<T extends Record<string, unknown>>(
  row: T,
  canViewRates: boolean
): T {
  if (canViewRates) return row;
  const masked = { ...row };
  for (const key of ['unit_rate', 'estimated_rate', 'gst_amount', 'total_amount', 'line_total', 'budget_amount', 'committed_amount', 'actual_amount']) {
    if (key in masked) {
      (masked as Record<string, unknown>)[key] = null;
    }
  }
  return masked;
}

export async function getCostVsBudgetReport(projectId: string, canViewRates = true) {
  const { data, error } = await supabase
    .from('v_cost_vs_budget')
    .select('*')
    .eq('project_id', projectId);

  if (error) throw error;
  return (data || []).map((row) => maskRatesIfUnauthorized(row, canViewRates));
}

export function exportCostLedgerCsv(
  rows: Array<{ cost_code: string; cost_code_name: string; budget_amount: number; committed_amount: number; actual_amount: number; variance_amount: number }>
): string {
  const header = 'Cost Code,Description,Budget (INR),Committed (INR),Actual (INR),Variance (INR)';
  const lines = rows.map(
    (r) => `"${r.cost_code}","${r.cost_code_name}",${r.budget_amount},${r.committed_amount},${r.actual_amount},${r.variance_amount}`
  );
  return [header, ...lines].join('\n');
}
