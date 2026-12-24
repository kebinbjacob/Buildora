import { describe, it, expect } from 'vitest';
import { validateBoqImportRows, computeLineAmounts } from '../boqService';
import { evaluateThreeWayMatch, maskRatesIfUnauthorized, canViewRatesForRole } from '../costControlService';

describe('Phase 1 Cost-Control Core', () => {
  it('validates BOQ CSV import rows and reports errors', () => {
    const result = validateBoqImportRows([
      {
        item_code: 'BOQ-01',
        description: 'PCC 1:4:8',
        unit: 'cum',
        quantity: 100,
        unit_rate: 4500,
        gst_rate: 18,
        cost_code: '01.02.001',
      },
      {
        item_code: '',
        description: 'Bad Row',
        unit: 'nos',
        quantity: -5,
        unit_rate: 100,
        gst_rate: 18,
        cost_code: 'INVALID',
      },
    ]);

    expect(result.valid).toHaveLength(1);
    expect(result.errors.length).toBeGreaterThanOrEqual(3);
  });

  it('computes INR line amounts with GST accurately', () => {
    const { base, gstAmount, totalAmount } = computeLineAmounts(10, 1000, 18);
    expect(base).toBe(10000);
    expect(gstAmount).toBe(1800);
    expect(totalAmount).toBe(11800);
  });

  it('enforces 3-way match (PO / GRN / Vendor Bill)', () => {
    const ok = evaluateThreeWayMatch(11800, 10, 10, 11800);
    expect(ok.matched).toBe(true);

    const overBilled = evaluateThreeWayMatch(11800, 10, 10, 12500);
    expect(overBilled.matched).toBe(false);
    expect(overBilled.reasons).toContain('Vendor bill total exceeds PO total');
  });

  it('masks rate and cost fields when view_rates permission is false', () => {
    const row = { item_code: 'BOQ-01', quantity: 100, unit_rate: 4500, total_amount: 531000 };
    const masked = maskRatesIfUnauthorized(row, false);
    expect(masked.quantity).toBe(100);
    expect(masked.unit_rate).toBeNull();
    expect(masked.total_amount).toBeNull();
  });

  it('enforces role-based rate visibility helper', () => {
    expect(canViewRatesForRole('SUPER_ADMIN')).toBe(true);
    expect(canViewRatesForRole('Project Manager')).toBe(true);
    expect(canViewRatesForRole('Site Engineer')).toBe(false);
    expect(canViewRatesForRole('Storekeeper')).toBe(false);
    expect(canViewRatesForRole(null)).toBe(false);
  });
});
