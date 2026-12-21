import { supabase } from '@/lib/supabase/client';

export type ApprovalDocType = 'PR' | 'PO' | 'PAYMENT' | 'VARIATION';

export interface IndianTaxInput {
  taxableAmount: number;
  gstRate: number;
  isInterstate: boolean;
  tdsRate?: number;
}

export interface IndianTaxBreakdown {
  taxableAmount: number;
  cgstRate: number;
  cgstAmount: number;
  sgstRate: number;
  sgstAmount: number;
  igstRate: number;
  igstAmount: number;
  totalGst: number;
  tdsRate: number;
  tdsAmount: number;
  grossWithGst: number;
  netPayable: number;
}

const round2 = (n: number) => Math.round(n * 100) / 100;

export function computeIndianTax(input: IndianTaxInput): IndianTaxBreakdown {
  const taxable = round2(Math.max(0, input.taxableAmount));
  const gstRate = Math.max(0, input.gstRate);
  const tdsRate = Math.max(0, input.tdsRate ?? 0);

  let cgstRate = 0;
  let cgstAmount = 0;
  let sgstRate = 0;
  let sgstAmount = 0;
  let igstRate = 0;
  let igstAmount = 0;

  if (input.isInterstate) {
    igstRate = gstRate;
    igstAmount = round2(taxable * (igstRate / 100));
  } else {
    cgstRate = round2(gstRate / 2);
    sgstRate = round2(gstRate / 2);
    cgstAmount = round2(taxable * (cgstRate / 100));
    sgstAmount = round2(taxable * (sgstRate / 100));
  }

  const totalGst = round2(cgstAmount + sgstAmount + igstAmount);
  const tdsAmount = round2(taxable * (tdsRate / 100));
  const grossWithGst = round2(taxable + totalGst);
  const netPayable = round2(grossWithGst - tdsAmount);

  return {
    taxableAmount: taxable,
    cgstRate,
    cgstAmount,
    sgstRate,
    sgstAmount,
    igstRate,
    igstAmount,
    totalGst,
    tdsRate,
    tdsAmount,
    grossWithGst,
    netPayable,
  };
}

interface ApprovalTier {
  min: number;
  max: number | null;
  roles: string[];
}

const DEFAULT_RULES: Record<ApprovalDocType, ApprovalTier[]> = {
  PR: [
    { min: 0, max: 50_000, roles: ['PM'] },
    { min: 50_000.01, max: 500_000, roles: ['PM'] },
    { min: 500_000.01, max: 2_500_000, roles: ['PM', 'Director'] },
    { min: 2_500_000.01, max: null, roles: ['PM', 'Director'] },
  ],
  PO: [
    { min: 0, max: 50_000, roles: ['PM'] },
    { min: 50_000.01, max: 500_000, roles: ['PM', 'Purchase Head'] },
    { min: 500_000.01, max: 2_500_000, roles: ['PM', 'Director'] },
    { min: 2_500_000.01, max: null, roles: ['Director', 'MD'] },
  ],
  PAYMENT: [
    { min: 0, max: 50_000, roles: ['Accounts Head'] },
    { min: 50_000.01, max: 500_000, roles: ['Accounts Head', 'PM'] },
    { min: 500_000.01, max: 2_500_000, roles: ['Director'] },
    { min: 2_500_000.01, max: null, roles: ['Director', 'MD'] },
  ],
  VARIATION: [
    { min: 0, max: 50_000, roles: ['PM'] },
    { min: 50_000.01, max: 500_000, roles: ['PM', 'QS'] },
    { min: 500_000.01, max: 2_500_000, roles: ['Director'] },
    { min: 2_500_000.01, max: null, roles: ['Director', 'Client'] },
  ],
};

export function getRequiredApproversLocal(
  docType: ApprovalDocType,
  amount: number,
  isOverrun = false
): string[] {
  const tiers = DEFAULT_RULES[docType];
  const idx = tiers.findIndex(
    (t) => amount >= t.min && (t.max === null || amount <= t.max)
  );
  if (idx === -1) return ['Director', 'MD'];
  if (isOverrun && idx < tiers.length - 1) {
    return tiers[idx + 1].roles;
  }
  return tiers[idx].roles;
}

export async function fetchRequiredApprovers(
  docType: ApprovalDocType,
  amount: number,
  isOverrun = false
): Promise<string[]> {
  const { data, error } = await supabase.rpc('fn_get_required_approvers', {
    p_doc_type: docType,
    p_amount: amount,
    p_is_overrun: isOverrun,
  });
  if (error || !Array.isArray(data)) {
    return getRequiredApproversLocal(docType, amount, isOverrun);
  }
  return data as string[];
}
