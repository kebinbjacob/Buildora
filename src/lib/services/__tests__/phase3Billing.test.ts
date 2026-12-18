import { describe, it, expect } from 'vitest';
import { computeClientInvoice, computeProjectMargin } from '../phase3Service';

describe('Phase 3 Client Billing & Margin', () => {
  it('computes client RA invoice with retention and GST in INR', () => {
    const res = computeClientInvoice(500000, 5, 18);
    expect(res.retentionAmount).toBe(25000);
    expect(res.gstAmount).toBe(85500);
    expect(res.netReceivable).toBe(560500);
  });

  it('computes project margin and margin %', () => {
    const res = computeProjectMargin(1000000, 820000);
    expect(res.margin).toBe(180000);
    expect(res.marginPct).toBe(18);
  });
});
