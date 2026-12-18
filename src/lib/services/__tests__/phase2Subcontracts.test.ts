import { describe, it, expect } from 'vitest';
import { computePaymentCertificate } from '../phase2Service';

describe('Phase 2 Subcontracts & Certificates', () => {
  it('computes payment certificate with retention and GST in INR', () => {
    const res = computePaymentCertificate(100000, 5, 18);
    expect(res.retentionAmount).toBe(5000);
    expect(res.gstAmount).toBe(17100);
    expect(res.netPayable).toBe(112100);
  });
});
