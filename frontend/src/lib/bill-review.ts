import type { BillDocument, BillItemInput, BillRecord, BillReviewInput } from "@/types/api";
/** Review PATCH replaces the editable document; exclude all computed fields. */
export function editableBill(bill:BillRecord):BillReviewInput {
  const d=bill.document;
  return {version:bill.version,supplier_name:d.supplier_name,supplier_contact:d.supplier_contact??null,
    supplier_location:d.supplier_location??null,invoice_number:d.invoice_number,invoice_date:d.invoice_date,
    declared_total:d.declared_total,subtotal:d.subtotal,discount:d.discount,tax:d.tax,other_charges:d.other_charges,
    extraction_warnings:[...d.extraction_warnings],items:d.items.map((i):BillItemInput=>({
      raw_product_name:i.raw_product_name,product_id:i.product_id,new_product:i.new_product?{...i.new_product}:null,
      quantity:i.quantity,received_quantity:i.received_quantity,unit:i.unit,pack_size:i.pack_size,
      unit_rate:i.unit_rate,line_total:i.line_total,line_discount:i.line_discount??null}))};
}
export function hasFinancialWarnings(d:BillDocument) {
  return (d.flags??[]).some(f=>["PRICE_HIKE","LINE_TOTAL_MISMATCH","BILL_TOTAL_MISMATCH","POSSIBLE_OVERPRICING","SHORT_DELIVERY","OVER_DELIVERY","UNCERTAIN_EXTRACTION"].includes(f.flag_type));
}
