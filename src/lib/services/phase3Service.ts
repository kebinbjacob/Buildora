export function computeClientInvoice(
  grossAmount: number,
  retentionPct: number,
  gstRate: number
) {
  const retentionAmount = Math.round(grossAmount * (retentionPct / 100) * 100) / 100;
  const taxable = Math.round((grossAmount - retentionAmount) * 100) / 100;
  const gstAmount = Math.round(taxable * (gstRate / 100) * 100) / 100;
  const netReceivable = Math.round((taxable + gstAmount) * 100) / 100;
  return { retentionAmount, gstAmount, netReceivable };
}

export function computeProjectMargin(totalBilled: number, totalActualCost: number) {
  const margin = Math.round((totalBilled - totalActualCost) * 100) / 100;
  const marginPct = totalBilled > 0 ? Math.round((margin / totalBilled) * 10000) / 100 : 0;
  return { margin, marginPct };
}
