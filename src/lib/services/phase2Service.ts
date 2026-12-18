export function computePaymentCertificate(
  grossAmount: number,
  retentionPct: number,
  gstRate: number
) {
  const retentionAmount = Math.round(grossAmount * (retentionPct / 100) * 100) / 100;
  const taxable = Math.round((grossAmount - retentionAmount) * 100) / 100;
  const gstAmount = Math.round(taxable * (gstRate / 100) * 100) / 100;
  const netPayable = Math.round((taxable + gstAmount) * 100) / 100;
  return { retentionAmount, gstAmount, netPayable };
}
