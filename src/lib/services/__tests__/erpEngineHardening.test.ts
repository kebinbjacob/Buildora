import { describe, it, expect } from 'vitest';
import { computeIndianTax, getRequiredApproversLocal } from '../taxAndApprovalService';
import { buildTallyVoucherXml, buildGstSummaryCsv } from '../../utils/tallyExport';

describe('ERP Engine Hardening', () => {
  it('computes intra-state CGST/SGST split and TDS accurately', () => {
    const res = computeIndianTax({
      taxableAmount: 100000,
      gstRate: 18,
      isInterstate: false,
      tdsRate: 2,
    });
    expect(res.cgstRate).toBe(9);
    expect(res.sgstRate).toBe(9);
    expect(res.cgstAmount).toBe(9000);
    expect(res.sgstAmount).toBe(9000);
    expect(res.igstAmount).toBe(0);
    expect(res.totalGst).toBe(18000);
    expect(res.tdsAmount).toBe(2000);
    expect(res.grossWithGst).toBe(118000);
    expect(res.netPayable).toBe(116000);
  });

  it('computes inter-state IGST accurately without CGST/SGST', () => {
    const res = computeIndianTax({
      taxableAmount: 250000,
      gstRate: 18,
      isInterstate: true,
    });
    expect(res.cgstAmount).toBe(0);
    expect(res.sgstAmount).toBe(0);
    expect(res.igstRate).toBe(18);
    expect(res.igstAmount).toBe(45000);
    expect(res.netPayable).toBe(295000);
  });

  it('resolves INR approval thresholds and escalates one level on overrun', () => {
    expect(getRequiredApproversLocal('PO', 40000)).toEqual(['PM']);
    expect(getRequiredApproversLocal('PO', 40000, true)).toEqual(['PM', 'Purchase Head']);
    expect(getRequiredApproversLocal('PO', 1000000)).toEqual(['PM', 'Director']);
    expect(getRequiredApproversLocal('PO', 1000000, true)).toEqual(['Director', 'MD']);
    expect(getRequiredApproversLocal('PAYMENT', 75000)).toEqual(['Accounts Head', 'PM']);
    expect(getRequiredApproversLocal('VARIATION', 3000000)).toEqual(['Director', 'Client']);
  });

  it('generates Tally Prime XML envelope and GST summary CSV', () => {
    const xml = buildTallyVoucherXml([
      {
        voucherType: 'Purchase',
        voucherNumber: 'BILL-001',
        date: '2026-12-20',
        partyLedger: 'UltraTech Cement',
        expenseOrIncomeLedger: 'Materials - Concrete',
        taxableAmount: 100000,
        cgstAmount: 9000,
        sgstAmount: 9000,
        tdsAmount: 2000,
        narration: 'Skyline Tower RCC M25',
      },
    ]);
    expect(xml).toContain('<ENVELOPE>');
    expect(xml).toContain('<VOUCHERNUMBER>BILL-001</VOUCHERNUMBER>');
    expect(xml).toContain('<LEDGERNAME>CGST</LEDGERNAME>');
    expect(xml).toContain('<LEDGERNAME>TDS Payable</LEDGERNAME>');

    const csv = buildGstSummaryCsv([
      {
        docType: 'Vendor Bill',
        docNumber: 'BILL-001',
        date: '2026-12-20',
        party: 'UltraTech Cement',
        taxableAmount: 100000,
        cgstAmount: 9000,
        sgstAmount: 9000,
        igstAmount: 0,
        tdsAmount: 2000,
        netAmount: 116000,
      },
    ]);
    expect(csv).toContain('CGST (INR),SGST (INR),IGST (INR),TDS (INR)');
    expect(csv).toContain('116000.00');
  });
});
