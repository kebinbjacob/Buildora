export interface TallyVoucherEntry {
  voucherType: 'Purchase' | 'Sales' | 'Payment' | 'Receipt' | 'Journal';
  voucherNumber: string;
  date: string; // YYYY-MM-DD
  partyLedger: string;
  expenseOrIncomeLedger: string;
  taxableAmount: number;
  cgstAmount?: number;
  sgstAmount?: number;
  igstAmount?: number;
  tdsAmount?: number;
  narration: string;
}

function escXml(val: string): string {
  return String(val)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

function toTallyDate(isoDate: string): string {
  return isoDate.replace(/-/g, '').slice(0, 8);
}

/**
 * Generates Tally Prime compatible XML Envelope for voucher import.
 */
export function buildTallyVoucherXml(vouchers: TallyVoucherEntry[], companyName = 'Buildora Construction'): string {
  const messages = vouchers
    .map((v) => {
      const dateStr = toTallyDate(v.date);
      const total =
        Math.round(
          (v.taxableAmount + (v.cgstAmount || 0) + (v.sgstAmount || 0) + (v.igstAmount || 0) - (v.tdsAmount || 0)) *
            100
        ) / 100;

      const isDebitParty = v.voucherType === 'Sales' || v.voucherType === 'Payment';
      const partyAmount = isDebitParty ? -total : total;
      const baseAmount = isDebitParty ? v.taxableAmount : -v.taxableAmount;

      const taxEntries: string[] = [];
      if (v.cgstAmount) {
        taxEntries.push(
          `<ALLLEDGERENTRIES.LIST><LEDGERNAME>CGST</LEDGERNAME><ISDEEMEDPOSITIVE>${isDebitParty ? 'No' : 'Yes'}</ISDEEMEDPOSITIVE><AMOUNT>${(isDebitParty ? v.cgstAmount : -v.cgstAmount).toFixed(2)}</AMOUNT></ALLLEDGERENTRIES.LIST>`
        );
      }
      if (v.sgstAmount) {
        taxEntries.push(
          `<ALLLEDGERENTRIES.LIST><LEDGERNAME>SGST</LEDGERNAME><ISDEEMEDPOSITIVE>${isDebitParty ? 'No' : 'Yes'}</ISDEEMEDPOSITIVE><AMOUNT>${(isDebitParty ? v.sgstAmount : -v.sgstAmount).toFixed(2)}</AMOUNT></ALLLEDGERENTRIES.LIST>`
        );
      }
      if (v.igstAmount) {
        taxEntries.push(
          `<ALLLEDGERENTRIES.LIST><LEDGERNAME>IGST</LEDGERNAME><ISDEEMEDPOSITIVE>${isDebitParty ? 'No' : 'Yes'}</ISDEEMEDPOSITIVE><AMOUNT>${(isDebitParty ? v.igstAmount : -v.igstAmount).toFixed(2)}</AMOUNT></ALLLEDGERENTRIES.LIST>`
        );
      }
      if (v.tdsAmount) {
        taxEntries.push(
          `<ALLLEDGERENTRIES.LIST><LEDGERNAME>TDS Payable</LEDGERNAME><ISDEEMEDPOSITIVE>${isDebitParty ? 'Yes' : 'No'}</ISDEEMEDPOSITIVE><AMOUNT>${(isDebitParty ? -v.tdsAmount : v.tdsAmount).toFixed(2)}</AMOUNT></ALLLEDGERENTRIES.LIST>`
        );
      }

      return `        <TALLYMESSAGE xmlns:UDF="TallyUDF">
          <VOUCHER VCHTYPE="${escXml(v.voucherType)}" ACTION="Create">
            <DATE>${dateStr}</DATE>
            <VOUCHERTYPENAME>${escXml(v.voucherType)}</VOUCHERTYPENAME>
            <VOUCHERNUMBER>${escXml(v.voucherNumber)}</VOUCHERNUMBER>
            <PARTYLEDGERNAME>${escXml(v.partyLedger)}</PARTYLEDGERNAME>
            <NARRATION>${escXml(v.narration)}</NARRATION>
            <ALLLEDGERENTRIES.LIST>
              <LEDGERNAME>${escXml(v.partyLedger)}</LEDGERNAME>
              <ISDEEMEDPOSITIVE>${isDebitParty ? 'Yes' : 'No'}</ISDEEMEDPOSITIVE>
              <AMOUNT>${partyAmount.toFixed(2)}</AMOUNT>
            </ALLLEDGERENTRIES.LIST>
            <ALLLEDGERENTRIES.LIST>
              <LEDGERNAME>${escXml(v.expenseOrIncomeLedger)}</LEDGERNAME>
              <ISDEEMEDPOSITIVE>${isDebitParty ? 'No' : 'Yes'}</ISDEEMEDPOSITIVE>
              <AMOUNT>${baseAmount.toFixed(2)}</AMOUNT>
            </ALLLEDGERENTRIES.LIST>
            ${taxEntries.join('\n            ')}
          </VOUCHER>
        </TALLYMESSAGE>`;
    })
    .join('\n');

  return `<?xml version="1.0" encoding="UTF-8"?>
<ENVELOPE>
  <HEADER>
    <TALLYREQUEST>Import Data</TALLYREQUEST>
  </HEADER>
  <BODY>
    <IMPORTDATA>
      <REQUESTDESC>
        <REPORTNAME>Vouchers</REPORTNAME>
        <STATICVARIABLES>
          <SVCURRENTCOMPANY>${escXml(companyName)}</SVCURRENTCOMPANY>
        </STATICVARIABLES>
      </REQUESTDESC>
      <REQUESTDATA>
${messages}
      </REQUESTDATA>
    </IMPORTDATA>
  </BODY>
</ENVELOPE>`;
}

export interface GstSummaryRow {
  docType: string;
  docNumber: string;
  date: string;
  party: string;
  taxableAmount: number;
  cgstAmount: number;
  sgstAmount: number;
  igstAmount: number;
  tdsAmount: number;
  netAmount: number;
}

export function buildGstSummaryCsv(rows: GstSummaryRow[]): string {
  const header = 'Doc Type,Doc #,Date,Party,Taxable (INR),CGST (INR),SGST (INR),IGST (INR),TDS (INR),Net Amount (INR)';
  const body = rows.map(
    (r) =>
      `"${r.docType}","${r.docNumber}","${r.date}","${r.party.replace(/"/g, '""')}",${r.taxableAmount.toFixed(2)},${r.cgstAmount.toFixed(2)},${r.sgstAmount.toFixed(2)},${r.igstAmount.toFixed(2)},${r.tdsAmount.toFixed(2)},${r.netAmount.toFixed(2)}`
  );
  return [header, ...body].join('\n');
}
