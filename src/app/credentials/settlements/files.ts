import type { Detail } from "./model";

export const templates = {
  bank: "entry_id,booked_on,currency,amount,reference",
  standard:
    "payout_id,paid_on,currency,transfer_reference,paid_amount,line_id,kind,payment_reference,gross,fee,net,refund_reference,original_reference",
};
export function download(name: string, csv: string) {
  const url = URL.createObjectURL(
    new Blob(["\uFEFF", csv], { type: "text/csv;charset=utf-8" }),
  );
  const a = document.createElement("a");
  a.download = name + ".csv";
  a.href = url;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
// Keep spreadsheet expressions inert in all text columns, including order IDs.
function cell(value: string | null) {
  const text = value ?? "";
  return (
    '"' + (/^[\s=+@-]/.test(text) ? "'" : "") + text.replaceAll('"', '""') + '"'
  );
}
export function exportReport(p: Detail) {
  const rows = [
    "payout_id,paid_on,provider,transfer_reference,currency,declared_minor,bank_entry,bank_currency,received_minor,variance_minor,status,payout_issues,line_id,kind,payment_reference,order_id,gross_minor,fee_minor,expected_fee_minor,net_minor,line_issues,refund_reference,refund_id,refund_status,credit_note_id,credit_note_number",
  ];
  const prefix = [p.payout, p.date, p.provider, p.reference, p.currency].map(
    cell,
  );
  for (const l of p.lines)
    rows.push(
      [
        ...prefix,
        p.declared,
        cell(p.credit?.entry ?? null),
        cell(p.credit?.currency ?? null),
        p.credit?.amount,
        p.variance,
        p.status,
        cell(p.issues.join("|")),
        cell(l.item),
        l.kind,
        cell(l.paymentRef),
        cell(l.payment?.orderId ?? null),
        l.gross,
        l.fee,
        l.expected,
        l.net,
        cell(l.issues.join("|")),
        cell(l.refundRef ?? null),
        cell(l.refund?.id ?? null),
        cell(l.refund?.status ?? null),
        cell(l.refund?.noteId ?? null),
        cell(l.refund?.noteNumber ?? null),
      ].join(","),
    );
  download("payrako-" + p.id, rows.join("\r\n"));
}
