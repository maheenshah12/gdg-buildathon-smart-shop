from datetime import date, timedelta
from decimal import Decimal, ROUND_HALF_UP
from app.config import settings
from app.schemas.models import BillDraft
from app.services.inventory import match_product, quantity_in_base, product_payload
from app.utils.core import decimal as D, money, normalize, Clarification, DomainError

FINANCIAL={'PRICE_HIKE','LINE_TOTAL_MISMATCH','BILL_TOTAL_MISMATCH','POSSIBLE_OVERPRICING','SHORT_DELIVERY','OVER_DELIVERY','UNCERTAIN_EXTRACTION'}
COST_UNCERTAIN={'LINE_TOTAL_MISMATCH','BILL_TOTAL_MISMATCH','SHORT_DELIVERY','OVER_DELIVERY','UNCERTAIN_EXTRACTION'}

def check_bill(draft,products,history,suppliers,other_bills=(),all_received=False):
    cfg=settings(); d=draft.model_dump(mode='json'); flags=[]; expected=[]
    supplier=next((s for s in suppliers if normalize(s['name'])==normalize(d['supplier_name'] or '')),None)
    d['normalized_supplier']=normalize(d['supplier_name'] or '')
    def flag(kind,message,index=None,**details):
        flags.append(dict(flag_type=kind,severity='warning' if kind in FINANCIAL else 'info',message=message,details={'item_index':index,**details}))
    required=['supplier_name','invoice_date','declared_total','discount','tax','other_charges']
    missing=[k for k in required if d.get(k) is None or d.get(k)=='']
    if missing: flag('UNCERTAIN_EXTRACTION','Review missing or unreadable bill fields.',missing_fields=missing)
    if d['extraction_warnings']: flag('UNCERTAIN_EXTRACTION','Review extraction warnings.',warnings=d['extraction_warnings'])
    for i,it in enumerate(d['items']):
        p=None
        if it['new_product']:
            p=it['new_product']; p['normalized_name']=normalize(p['name'])
        else:
            try: p=match_product(products,it['product_id'],it['raw_product_name']); it['product_id']=p['id']
            except Clarification as e: flag('UNKNOWN_PRODUCT','Select a product or explicitly create one.',i,**e.data)
        if all_received and it['received_quantity'] is None: it['received_quantity']=it['quantity']
        if any(it[k] is None for k in ['raw_product_name','quantity','unit','unit_rate','line_total']): flag('UNCERTAIN_EXTRACTION','Review missing item fields.',i)
        q=D(it['quantity']) if it['quantity'] is not None else None
        rate=D(it['unit_rate']) if it['unit_rate'] is not None else None
        it['calculated_line_total']=None; it['normalized_quantity']=None; it['normalized_rate']=None; it['normalized_received']=None
        if q is not None and rate is not None:
            amount=money(q*rate-D(it['line_discount'] or 0)); it['calculated_line_total']=str(amount); expected.append(amount)
            if amount<0: raise DomainError('Line discount exceeds line amount.')
            if it['line_total'] is not None and abs(amount-D(it['line_total']))>cfg.bill_rounding_tolerance_pkr:
                flag('LINE_TOTAL_MISMATCH','Quantity × rate less explicit line discount differs from stated total; review discount treatment.',i,calculated=amount,stated=it['line_total'],difference=D(it['line_total'])-amount)
        if p and q is not None and rate is not None and it['unit']:
            try:
                nq,factor=quantity_in_base(q,it['unit'],p,it['pack_size']); nr=rate/factor
                it['normalized_quantity']=str(nq); it['normalized_rate']=str(nr.quantize(Decimal('.0001'),rounding=ROUND_HALF_UP))
                if it['received_quantity'] is not None: it['normalized_received']=str(quantity_in_base(it['received_quantity'],it['unit'],p,it['pack_size'])[0])
            except Clarification as e: flag('UNCERTAIN_EXTRACTION',e.message,i,**e.data); continue
            prior=[h for h in history if h['product_id']==it['product_id'] and d['invoice_date'] and h['purchase_date']<d['invoice_date']]
            same=[h for h in prior if supplier and h['supplier_id']==supplier['id']]
            if same:
                prev=max(same,key=lambda h:(h['purchase_date'],h['created_at'],h['id'])); old=D(prev['unit_rate']); it['previous_rate']=str(old)
                if old>0:
                    change=(nr-old)/old*100; it['price_change_percent']=str(change)
                    if change>cfg.price_hike_threshold_percent: flag('PRICE_HIKE','Rate exceeds prior same-supplier rate by the configured threshold.',i,previous_rate=old,current_rate=nr,percent=change,date=prev['purchase_date'],potential_extra_cost=money((nr-old)*nq))
            recent=[h for h in prior if (not supplier or h['supplier_id']!=supplier['id']) and (date.fromisoformat(d['invoice_date'])-date.fromisoformat(h['purchase_date'])).days<=cfg.supplier_lookback_days and D(h['unit_rate'])>0]
            if recent:
                cheapest=min(recent,key=lambda h:D(h['unit_rate'])); old=D(cheapest['unit_rate'])
                if (nr-old)/old*100>cfg.price_hike_threshold_percent: flag('POSSIBLE_OVERPRICING','A cheaper comparable historical purchase was recorded; this is not a live quotation.',i,supplier_id=cheapest['supplier_id'],observed_rate=old,date=cheapest['purchase_date'],potential_difference=money((nr-old)*nq))
        if it['received_quantity'] is None: flag('DELIVERY_UNVERIFIED','Verify physical receipts before confirming.',i)
        elif q is not None:
            short=q-D(it['received_quantity'])
            if short>0: flag('SHORT_DELIVERY','Verified received quantity is below billed quantity; no refund is assumed.',i,missing_quantity=short,missing_value=money(short*rate) if rate is not None else None)
            if short<0: flag('OVER_DELIVERY','Received quantity exceeds invoiced quantity; review.',i,extra_quantity=-short)
    d['calculated_total']=None
    if len(expected)==len(d['items']) and expected:
        subtotal=sum(expected)
        if d['subtotal'] is not None and abs(subtotal-D(d['subtotal']))>cfg.bill_rounding_tolerance_pkr: flag('BILL_TOTAL_MISMATCH','Stated subtotal differs from calculated lines.',calculated_subtotal=subtotal,stated_subtotal=d['subtotal'])
        if all(d[k] is not None for k in ['discount','tax','other_charges']):
            total=money(subtotal-D(d['discount'])+D(d['tax'])+D(d['other_charges'])); d['calculated_total']=str(total)
            if total<0: raise DomainError('Bill total cannot be negative.')
            if d['declared_total'] is not None and abs(total-D(d['declared_total']))>cfg.bill_rounding_tolerance_pkr: flag('BILL_TOTAL_MISMATCH','Calculated total differs from declared total.',calculated=total,declared=d['declared_total'],difference=D(d['declared_total'])-total)
    duplicates=[b['id'] for b in other_bills if d['invoice_number'] and normalize(b.get('supplier_name') or '')==d['normalized_supplier'] and normalize(b.get('invoice_number') or '')==normalize(d['invoice_number'])]
    if duplicates: flag('POSSIBLE_DUPLICATE','Supplier and invoice number already recorded.',bill_ids=duplicates)
    d['flags']=flags
    d['cost_uncertain']=any(f['flag_type'] in COST_UNCERTAIN for f in flags) or any(D(d.get(k) or 0)!=0 for k in ['discount','tax','other_charges']) or any(D(it.get('line_discount') or 0)!=0 for it in d['items'])
    d['cost_note']='Unknown average cost when receipt/total uncertainty or unallocated charges/discounts exist; no assumed refund. Otherwise weighted normalized invoice rate on received goods.'
    return d

def evaluate(repo,draft,bill_id=None,all_received=False):
    return check_bill(draft,repo.rows('products'),repo.rows('price_history'),repo.rows('suppliers'),
        [b for b in repo.rows('bills') if b['id']!=str(bill_id)],all_received)

def draft_from_document(document):
    allowed=BillDraft.model_fields
    d={k:v for k,v in document.items() if k in allowed}
    from app.schemas.models import BillItem,Product
    d['items']=[{k:v for k,v in it.items() if k in BillItem.model_fields} for it in d['items']]
    for it in d['items']:
        if it.get('new_product'): it['new_product']={k:v for k,v in it['new_product'].items() if k in Product.model_fields}
    return BillDraft.model_validate(d)
