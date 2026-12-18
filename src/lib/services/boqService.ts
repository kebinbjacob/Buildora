import { supabase } from '@/lib/supabase/client';

export interface BoqImportRow {
  item_code: string;
  description: string;
  unit: string;
  quantity: number;
  unit_rate: number;
  gst_rate: number;
  cost_code: string;
}

export interface BoqImportError {
  row: number;
  field: string;
  message: string;
}

export function validateBoqImportRows(rows: Partial<BoqImportRow>[]): {
  valid: BoqImportRow[];
  errors: BoqImportError[];
} {
  const valid: BoqImportRow[] = [];
  const errors: BoqImportError[] = [];

  rows.forEach((r, idx) => {
    const rowNum = idx + 1;
    if (!r.item_code?.trim()) errors.push({ row: rowNum, field: 'item_code', message: 'Item code is required' });
    if (!r.description?.trim()) errors.push({ row: rowNum, field: 'description', message: 'Description is required' });
    if (!r.unit?.trim()) errors.push({ row: rowNum, field: 'unit', message: 'Unit is required' });
    if (!r.cost_code?.trim() || !/^\d+\.\d+\.\d+$/.test(r.cost_code.trim())) {
      errors.push({ row: rowNum, field: 'cost_code', message: 'Cost code must be 3-level (e.g. 01.02.003)' });
    }
    if (typeof r.quantity !== 'number' || r.quantity <= 0) {
      errors.push({ row: rowNum, field: 'quantity', message: 'Quantity must be > 0' });
    }
    if (typeof r.unit_rate !== 'number' || r.unit_rate < 0) {
      errors.push({ row: rowNum, field: 'unit_rate', message: 'Unit rate must be >= 0' });
    }
    if (typeof r.gst_rate !== 'number' || r.gst_rate < 0 || r.gst_rate > 28) {
      errors.push({ row: rowNum, field: 'gst_rate', message: 'GST rate must be between 0 and 28' });
    }

    const rowHasError = errors.some((e) => e.row === rowNum);
    if (!rowHasError) {
      valid.push({
        item_code: r.item_code!.trim(),
        description: r.description!.trim(),
        unit: r.unit!.trim(),
        quantity: r.quantity!,
        unit_rate: r.unit_rate!,
        gst_rate: r.gst_rate!,
        cost_code: r.cost_code!.trim(),
      });
    }
  });

  return { valid, errors };
}

export function computeLineAmounts(quantity: number, unitRate: number, gstRate: number) {
  const base = Math.round(quantity * unitRate * 100) / 100;
  const gstAmount = Math.round(base * (gstRate / 100) * 100) / 100;
  const totalAmount = Math.round((base + gstAmount) * 100) / 100;
  return { base, gstAmount, totalAmount };
}

export async function deriveBudgetFromBoq(projectId: string, boqVersionId: string) {
  const { data: items, error } = await supabase
    .from('boq_items')
    .select('cost_code_id, total_amount')
    .eq('project_id', projectId)
    .eq('boq_version_id', boqVersionId);

  if (error) throw error;

  const byCostCode = new Map<string, number>();
  for (const item of items || []) {
    const prev = byCostCode.get(item.cost_code_id) || 0;
    byCostCode.set(item.cost_code_id, prev + Number(item.total_amount || 0));
  }

  const rows = Array.from(byCostCode.entries()).map(([cost_code_id, budget_amount]) => ({
    project_id: projectId,
    boq_version_id: boqVersionId,
    cost_code_id,
    budget_amount: Math.round(budget_amount * 100) / 100,
    currency: 'INR',
  }));

  if (rows.length === 0) return [];
  const { data: inserted, error: upsertErr } = await supabase
    .from('budget_lines')
    .upsert(rows, { onConflict: 'project_id,cost_code_id' })
    .select();

  if (upsertErr) throw upsertErr;
  return inserted || [];
}
