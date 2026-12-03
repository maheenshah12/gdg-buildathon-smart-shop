from concurrent.futures import ThreadPoolExecutor
from decimal import Decimal
from uuid import uuid4
import pytest
from psycopg import Error
from app.schemas.models import BillDraft
from app.services.bills import check_bill
from app.utils.core import today

pytestmark=pytest.mark.postgres

def sale(pid,q='2'): return {'items':[{'product_id':pid,'quantity':q}]}

def test_sale_and_duplicate(pg):
    pid=pg.product(); pg.add(pid); key=str(uuid4())
    first=pg.rpc('record_sale',sale(pid),key); second=pg.rpc('record_sale',sale(pid),key)
    assert first==second and pg.stock(pid)[0]==8
    assert first['total_pkr']=='320.00'
    with pytest.raises(Error): pg.rpc('record_sale',sale(pid,'3'),key)
    assert pg.stock(pid)[0]==8

def test_atomic_rollback_multiline(pg):
    a=pg.product('Sugar'); b=pg.product('Rice'); pg.add(a); pg.add(b,'1')
    before=pg.con.execute('select count(*) from public.stock_movements where shop_id=%s',(pg.shop,)).fetchone()[0]
    with pytest.raises(Error): pg.rpc('record_sale',{'items':[{'product_id':a,'quantity':2},{'product_id':b,'quantity':2}]})
    assert pg.stock(a)[0]==10 and pg.stock(b)[0]==1
    assert pg.con.execute('select count(*) from public.stock_movements where shop_id=%s',(pg.shop,)).fetchone()[0]==before
    assert pg.con.execute('select count(*) from public.sales where shop_id=%s',(pg.shop,)).fetchone()[0]==0

def test_repeated_product_availability(pg):
    pid=pg.product(); pg.add(pid,'3')
    with pytest.raises(Error): pg.rpc('record_sale',{'items':[{'product_id':pid,'quantity':2},{'product_id':pid,'quantity':2}]})
    assert pg.stock(pid)[0]==3

@pytest.mark.parametrize('payload',[{}, {'items':[]}, {'items':[{'quantity':'NaN'}]}])
def test_invalid_sale_transaction_rejected(pg,payload):
    pid=pg.product(); pg.add(pid)
    if payload.get('items'): payload['items'][0]['product_id']=pid
    with pytest.raises(Error): pg.rpc('record_sale',payload)
    assert pg.stock(pid)[0]==10

def test_agent_retry_uses_original_input_not_model_arguments(pg):
    pid=pg.product(); pg.add(pid); key=str(uuid4())
    payload={'tool':'record_sale','request_hash':'original-user-message-hash','arguments':sale(pid)}
    a=pg.rpc('agent',payload,key)
    b=pg.rpc('agent',{**payload,'arguments':sale(pid,'5')},key)
    assert a==b and pg.stock(pid)[0]==8
    with pytest.raises(Error): pg.rpc('agent',{**payload,'request_hash':'changed-message'},key)

def test_add_set_remove_unknown_cost(pg):
    pid=pg.product(); pg.add(pid,'10'); pg.add(pid,'3','set'); pg.add(pid,'1','remove')
    assert pg.stock(pid)==(Decimal(2),None)

def test_tenant_isolation_and_roles(pg):
    pid=pg.product(); other=str(uuid4()); pg.con.execute('insert into auth.users values(%s)',(other,))
    other_shop=pg.con.execute('select public.ensure_shop(%s)',(other,)).fetchone()[0]['id']
    with pytest.raises(Error): pg.rpc('record_sale',sale(pid),user_id=other)
    with pytest.raises(Error): pg.rpc('record_sale',sale(pid),user_id=other,shop_id=other_shop)
    with pg.con.transaction():
        pg.con.execute("select set_config('request.jwt.claim.sub',%s,true)",(other,))
        pg.con.execute('set local role authenticated')
        assert pg.con.execute('select id from public.products where id=%s',(pid,)).fetchall()==[]
        with pytest.raises(Error):
            with pg.con.transaction(): pg.con.execute('select public.ensure_shop(%s)',(other,))
        with pytest.raises(Error):
            with pg.con.transaction(): pg.con.execute("update public.stock set quantity=999 where product_id=%s",(pid,))

def test_concurrent_sale_and_retry(pg):
    import psycopg
    from psycopg.types.json import Jsonb
    pid=pg.product(); pg.add(pid,'3')
    def call(key):
        with psycopg.connect(pg.dsn,autocommit=True) as con:
            try: return con.execute('select public.shop_execute(%s,%s,%s,%s,%s)',(pg.user,pg.shop,'record_sale',key,Jsonb(sale(pid,'2')))).fetchone()[0]
            except Error: return 'conflict'
    with ThreadPoolExecutor(2) as pool: results=list(pool.map(call,[str(uuid4()),str(uuid4())]))
    assert results.count('conflict')==1 and pg.stock(pid)[0]==1
    pg.add(pid,'10'); key=str(uuid4())
    with ThreadPoolExecutor(2) as pool: results=list(pool.map(call,[key,key]))
    assert results[0]==results[1] and pg.stock(pid)[0]==9

def make_bill(pg,pid,rate='100',received='10',number=None):
    p=pg.con.execute('select to_jsonb(p) from public.products p where id=%s',(pid,)).fetchone()[0]
    d=BillDraft(supplier_name='Synthetic Supplier',invoice_number=number or str(uuid4()),invoice_date=today(),declared_total=str(Decimal(rate)*10),subtotal=str(Decimal(rate)*10),discount=0,tax=0,other_charges=0,
        items=[dict(raw_product_name=p['name'],product_id=pid,quantity=10,received_quantity=received,unit=p['base_unit'],unit_rate=rate,line_total=str(Decimal(rate)*10))])
    doc=check_bill(d,[p],[],[])
    b=pg.rpc('create_bill',{'image_hash':str(uuid4()),'document':doc})
    return b,doc

def test_confirmation_weighted_and_duplicate(pg):
    pid=pg.product(); b,doc=make_bill(pg,pid)
    payload=dict(bill_id=b['id'],version=1,document=doc,acknowledge_financial_warnings=True)
    result=pg.rpc('confirm_bill',payload)
    assert pg.stock(pid)==(Decimal(10),Decimal(100))
    assert pg.rpc('confirm_bill',payload)==result and pg.stock(pid)[0]==10
    b2,doc2=make_bill(pg,pid,'200')
    pg.rpc('confirm_bill',dict(bill_id=b2['id'],version=1,document=doc2,acknowledge_financial_warnings=True))
    assert pg.stock(pid)==(Decimal(20),Decimal(150))
    pg.rpc('record_sale',sale(pid))
    assert pg.con.execute('select cost_at_sale from public.sales where shop_id=%s',(pg.shop,)).fetchone()[0]==150

def test_short_delivery_unknown_cost_and_warning_gate(pg):
    pid=pg.product(); b,doc=make_bill(pg,pid,received='8')
    payload=dict(bill_id=b['id'],version=1,document=doc,acknowledge_financial_warnings=False)
    with pytest.raises(Error): pg.rpc('confirm_bill',payload)
    assert pg.stock(pid)[0]==0
    pg.rpc('confirm_bill',{**payload,'acknowledge_financial_warnings':True})
    assert pg.stock(pid)==(Decimal(8),None)

def test_review_version_and_confirmed_immutable(pg):
    pid=pg.product(); b,doc=make_bill(pg,pid)
    pg.rpc('review_bill',dict(bill_id=b['id'],version=1,document=doc))
    with pytest.raises(Error): pg.rpc('review_bill',dict(bill_id=b['id'],version=1,document=doc))
    with pytest.raises(Error): pg.rpc('confirm_bill',dict(bill_id=b['id'],version=1,document=doc,acknowledge_financial_warnings=True))
    pg.rpc('confirm_bill',dict(bill_id=b['id'],version=2,document=doc,acknowledge_financial_warnings=True))
    with pytest.raises(Error): pg.rpc('review_bill',dict(bill_id=b['id'],version=3,document=doc))

def test_atomic_new_product_confirmation(pg):
    pid=pg.product(); b,doc=make_bill(pg,pid)
    doc['items'][0]['product_id']=None
    doc['items'][0]['new_product']=dict(name='New Rice',normalized_name='new rice',base_unit='kg',aliases=[],selling_price='250')
    result=pg.rpc('confirm_bill',dict(bill_id=b['id'],version=1,document=doc,acknowledge_financial_warnings=True))
    assert result['items'][0]['product_id']!=pid
    assert pg.stock(result['items'][0]['product_id'])[0]==10

def test_synthetic_seed_counts_repeatability_and_ledger(pg):
    result=pg.con.execute('select public.seed_synthetic_demo(%s)',(pg.user,)).fetchone()[0]
    assert result['is_demo']
    repeated=pg.con.execute('select public.seed_synthetic_demo(%s)',(pg.user,)).fetchone()[0]
    assert result==repeated
    for table,count in [('products',25),('suppliers',3),('bills',30),('sales',200),('price_history',675)]:
        assert pg.con.execute(f'select count(*) from public.{table} where shop_id=%s',(pg.shop,)).fetchone()[0]==count
    assert pg.con.execute("select count(*) from public.stock where shop_id=%s and quantity<5",(pg.shop,)).fetchone()[0]==5
    assert pg.con.execute('''select count(*) from (
      select product_id,sum(quantity_change) quantity from public.stock_movements where shop_id=%s group by product_id
      ) m join public.stock s on s.product_id=m.product_id where s.shop_id=%s and s.quantity<>m.quantity''',(pg.shop,pg.shop)).fetchone()[0]==0
    assert pg.con.execute('''select count(*) from (select previous_quantity,
      lag(new_quantity,1,0::numeric) over(partition by product_id order by created_at,id) previous
      from public.stock_movements where shop_id=%s) m where previous_quantity<>previous''',(pg.shop,)).fetchone()[0]==0
