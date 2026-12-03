from datetime import timedelta
from decimal import Decimal
from uuid import uuid4
import pytest
from app.schemas.models import BillDraft
from app.services.bills import check_bill
from app.services.reports import compare,reorder,sales
from app.utils.core import today

def draft(**changes):
    data=dict(supplier_name='Synthetic Wholesale',invoice_number='DEMO-1',invoice_date=today(),declared_total='1000',subtotal='1000',discount='0',tax='0',other_charges='0',items=[dict(raw_product_name='Sugar',quantity='10',unit='kg',unit_rate='100',line_total='1000')])
    data.update(changes); return BillDraft(**data)

def checked(repo,d=None,**kwargs): return check_bill(d or draft(),repo.rows('products'),repo.rows('price_history'),repo.rows('suppliers'),**kwargs)
def kinds(doc): return {f['flag_type'] for f in doc['flags']}

def test_unverified_not_short(repo):
    result=checked(repo)
    assert 'DELIVERY_UNVERIFIED' in kinds(result) and 'SHORT_DELIVERY' not in kinds(result)
    assert result['calculated_total']=='1000.00'

def test_short_preserved_blanket(repo):
    d=draft(); d.items[0].received_quantity=Decimal(8)
    result=checked(repo,d,all_received=True)
    assert 'SHORT_DELIVERY' in kinds(result)
    assert result['items'][0]['normalized_received']=='8'
    assert result['cost_uncertain']

def test_blanket_verifies(repo):
    result=checked(repo,all_received=True)
    assert 'DELIVERY_UNVERIFIED' not in kinds(result)
    assert result['items'][0]['normalized_received']=='10'

@pytest.mark.parametrize('rate,flag',[('105',False),('105.01',True)])
def test_strict_price_threshold(repo,rate,flag):
    p=repo.data['products'][0]; s=repo.data['suppliers'][0]
    repo.data['price_history']=[dict(id=str(uuid4()),product_id=p['id'],supplier_id=s['id'],unit_rate='100',purchase_quantity='1',purchase_date=str(today()-timedelta(days=1)),created_at='2026-01-01T00:00:00Z')]
    d=draft(); d.items[0].unit_rate=Decimal(rate)
    assert ('PRICE_HIKE' in kinds(checked(repo,d)))==flag

def test_future_history_excluded(repo):
    p=repo.data['products'][0]; s=repo.data['suppliers'][0]
    repo.data['price_history']=[dict(id='1',product_id=p['id'],supplier_id=s['id'],unit_rate='1',purchase_date=str(today()+timedelta(days=1)),created_at='2026-01-01T00:00:00Z')]
    assert 'PRICE_HIKE' not in kinds(checked(repo))

def test_totals_and_tax(repo):
    result=checked(repo,draft(discount='50',tax='100',other_charges='20',declared_total='1070'))
    assert result['calculated_total']=='1070.00'
    assert 'BILL_TOTAL_MISMATCH' not in kinds(result)
    assert result['cost_uncertain']

def test_unknown_charges_not_zero(repo):
    result=checked(repo,draft(tax=None))
    assert result['calculated_total'] is None and 'UNCERTAIN_EXTRACTION' in kinds(result)

def test_line_mismatch(repo):
    d=draft(); d.items[0].line_total=Decimal(1200)
    assert 'LINE_TOTAL_MISMATCH' in kinds(checked(repo,d))

def test_explicit_line_discount(repo):
    d=draft(subtotal='900',declared_total='900'); d.items[0].line_discount=Decimal(100); d.items[0].line_total=Decimal(900)
    assert 'LINE_TOTAL_MISMATCH' not in kinds(checked(repo,d))

def test_duplicate(repo):
    result=checked(repo,other_bills=[{'id':'x','supplier_name':'Synthetic Wholesale','invoice_number':'DEMO-1'}])
    assert 'POSSIBLE_DUPLICATE' in kinds(result)

def test_missing_product(repo):
    d=draft(); d.items[0].raw_product_name='Unknown Brand'
    assert 'UNKNOWN_PRODUCT' in kinds(checked(repo,d))

def test_common_basket_and_weighted(repo):
    p=repo.data['products'][0]; sid=repo.data['suppliers'][0]['id']; other=str(uuid4())
    repo.data['suppliers'].append(dict(id=other,name='Synthetic Cheaper'))
    def h(rate,q,s): return dict(id=str(uuid4()),product_id=p['id'],supplier_id=s,unit_rate=rate,purchase_quantity=q,purchase_date=str(today()),created_at='2026-01-01T00:00:00Z')
    repo.data['price_history']=[h('100','2',sid),h('130','1',sid),h('90','3',other)]
    result=compare(repo)
    assert result['best_historical_supplier']==other
    assert result['common_product_count']==1
    assert next(o for o in result['products'][0]['suppliers'] if o['supplier_id']==sid)['weighted_average_rate']==110

def test_no_common_basket(repo):
    assert compare(repo)['best_historical_supplier'] is None

def test_reorder_sparse(repo):
    repo.data['products'][0]['created_at']=str(today())+'T00:00:00+05:00'
    repo.data['stock'][0]['quantity']='0'
    result=reorder(repo)['products'][0]
    assert result['observed_days']==1 and result['days_remaining'] is None
    assert result['reorder_quantity']==5 and result['urgency']=='critical'

def test_business_date_profit_coverage(repo):
    p=repo.data['products'][0]; day=today()
    repo.data['sales']=[dict(id=str(uuid4()),product_id=p['id'],quantity='2',unit_price='160',total_amount='320',cost_at_sale=None,transaction_id='same',created_at=str(day-timedelta(days=1))+'T20:00:00Z')]
    result=sales(repo)
    assert result['revenue']==320 and result['transaction_count']==1
    assert result['estimated_gross_profit_known_costs'] is None and not result['cost_coverage']['complete']
