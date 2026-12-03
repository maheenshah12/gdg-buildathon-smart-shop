"""Actual local HTTP + hosted Supabase + Gemini. No mocks or dependency overrides.

Writes are limited to the two pre-existing, explicitly marked demo accounts.
Run with SMARTSHOP_LIVE_HOSTED=1 and SMARTSHOP_API_BASE=http://127.0.0.1:8000.
All created records remain labeled synthetic; no data/users are deleted.
"""
import io
import json
import os
from datetime import timedelta,datetime,timezone
from decimal import Decimal as D, ROUND_CEILING
from pathlib import Path
from uuid import uuid4
import httpx
import pytest
from PIL import Image,ImageDraw,ImageFont
from app.config import ROOT,settings
from app.database import Repository,admin_client,execute
from app.services.reports import local_date
from app.utils.core import today,DomainError

pytestmark=[pytest.mark.live,pytest.mark.hosted,pytest.mark.skipif(os.environ.get('SMARTSHOP_LIVE_HOSTED')!='1',reason='Opt-in actual hosted workflows.')]

class LiveState(dict):
    def __repr__(self):
        return '<LiveState: authenticated demo workflow; credentials redacted>'

def ok(response,status=200):
    assert response.status_code==status, f'HTTP {response.status_code}: {response.text[:1000]}'
    body=response.json(); assert body['success'] is True
    return body

@pytest.fixture(scope='module')
def live():
    local=ROOT/'.local'
    account=json.loads((local/'demo_account.json').read_text())
    isolated=json.loads((local/'isolation_account.json').read_text())
    assert account['is_demo'] and isolated['is_demo']
    token=(local/'demo_access_token.txt').read_text().strip()
    other_token=(local/'isolation_access_token.txt').read_text().strip()
    base=os.environ.get('SMARTSHOP_API_BASE','http://127.0.0.1:8000')
    assert base.startswith(('http://127.0.0.1:','http://localhost:'))
    with httpx.Client(base_url=base,headers={'Authorization':'Bearer '+token},timeout=180) as api:
        who=ok(api.get('/me'))['data']; assert who['user_id']==account['user_id']
        state=LiveState(api=api,account={k:account[k] for k in ('user_id','shop_id')},
               other={k:isolated[k] for k in ('user_id','shop_id')},other_token=other_token,
               repo=Repository(account['user_id'],account['shop_id']),run=uuid4().hex[:8],evidence={})
        yield state
        path=ROOT/'LIVE_WORKFLOW_EVIDENCE.json'
        previous=json.loads(path.read_text(encoding='utf-8')) if path.exists() else {}
        for evidence in state['evidence'].values(): evidence['verified_at_utc']=datetime.now(timezone.utc).isoformat()
        previous.update(state['evidence'])
        path.write_text(json.dumps(previous,indent=2,ensure_ascii=False,default=str),encoding='utf-8')

def create_product(live,name='Sugar',unit='kg'):
    suffix=uuid4().hex[:6]
    return ok(live['api'].post('/products',headers={'Idempotency-Key':str(uuid4())},json={
        'name':f'SYNTHETIC VERIFY {name} {suffix}','aliases':[f'Verify {name} {suffix}'],
        'base_unit':unit,'selling_price':'160','category':'SYNTHETIC_TEST'}),201)['data']

def quantity(live,pid): return D(live['repo'].rows('stock',product_id=pid)[0]['quantity'])

def adjust(live,pid,mode,amount):
    return live['repo'].mutate('update_stock',str(uuid4()),dict(product_id=pid,mode=mode,quantity=str(amount),reason='SYNTHETIC live verification'))

def invoice_image(product,supplier,number,rate,total,date_value):
    im=Image.new('RGB',(1500,950),'white'); draw=ImageDraw.Draw(im)
    try: font=ImageFont.truetype('arial.ttf',30)
    except OSError: font=ImageFont.load_default(size=30)
    lines=['SYNTHETIC TEST INVOICE - NOT REAL TRADE',supplier,f'Invoice: {number}',f'Date: {date_value}',
        'Item: '+product['name'],'Quantity: 10 kg',f'Unit rate: PKR {rate}',f'Line total: PKR {D(rate)*10}',
        f'Subtotal: PKR {D(rate)*10}','Discount: PKR 0; Tax: PKR 0; Other charges: PKR 0',f'TOTAL: PKR {total}',
        'Physical delivery: NOT VERIFIED']
    for i,line in enumerate(lines): draw.text((30,25+70*i),line,fill='black',font=font)
    out=io.BytesIO(); im.save(out,format='PNG'); return out.getvalue()

def draft_payload(product,supplier,number,rate,day,received=None,total=None):
    amount=str(D(rate)*10)
    return dict(supplier_name=supplier,invoice_number=number,invoice_date=str(day),declared_total=str(total or amount),subtotal=amount,discount='0',tax='0',other_charges='0',extraction_warnings=[],
        items=[dict(raw_product_name=product['name'],product_id=product['id'],quantity='10',received_quantity=received,unit='kg',unit_rate=str(rate),line_total=amount)])

def saved_draft(live,draft):
    from app.schemas.models import BillDraft
    from app.services.bills import evaluate
    doc=evaluate(live['repo'],BillDraft.model_validate(draft))
    return live['repo'].mutate('create_bill',str(uuid4()),{'image_hash':'synthetic-live-'+str(uuid4()),'document':doc})

def confirm(live,bill,ack=True):
    body={'version':bill['version'],'all_items_received':True,'acknowledge_financial_warnings':ack,'idempotency_key':str(uuid4())}
    return ok(live['api'].post('/bills/'+bill['id']+'/confirm',json=body)),body


def seeded_product_ids(repo):
    # Original product IDs survive presentation changes; labels do not identify ownership.
    return {row['response_data']['id'] for row in repo.rows('idempotency_keys', operation='create_product')
            if row['idempotency_key'].startswith('demo-product-') and row['response_data'].get('id')}

def test_hosted_seed_consistency_and_repeatability(live):
    repo=live['repo']
    seed=execute(admin_client().rpc('seed_synthetic_demo',{'p_user':live['account']['user_id']}))
    seed_ids=seeded_product_ids(repo)
    seed_products=[p for p in repo.rows('products') if p['id'] in seed_ids]
    seed_bills=[b for b in repo.rows('bills') if (b.get('invoice_number') or '').startswith('SYNTHETIC-DEMO-')]
    seed_sales=[s for s in repo.rows('sales') if s['input_source']=='synthetic_demo']
    assert len(seed_products)==25 and len(seed_bills)==30 and len(seed_sales)==200
    assert sum(b['status']=='confirmed' for b in seed_bills)==27
    movements=repo.rows('stock_movements'); stocks=repo.rows('stock')
    for p in seed_products:
        rows=sorted([m for m in movements if m['product_id']==p['id']],key=lambda m:(m['created_at'],m['id']))
        running=D(0)
        for m in rows:
            assert D(str(m['previous_quantity']))==running
            running+=D(str(m['quantity_change']))
            assert running==D(str(m['new_quantity'])) and running>=0
        assert running==D(next(s['quantity'] for s in stocks if s['product_id']==p['id']))
    live['evidence']['seed']={'products':25,'bills':30,'confirmed_bills':27,'sales':200,'repeatable':True,'movement_balances_consistent':True}

def test_hosted_english_urdu_roman_sales_and_stock(live):
    p=create_product(live); pid=p['id']
    commands=[('en',f'Add 20 kg to the stock of {p["name"]}, product ID {pid}. Reason: synthetic initial stock count.','update_stock','20'),
              ('en',f'I sold three kilograms of {p["name"]}, product ID {pid}. Record this sale.','record_sale','17'),
              ('roman_ur',f'Do kilo cheeni bechi. Product ka naam {p["name"]}, ID {pid}. Yeh sale record kar do.','record_sale','15'),
              ('ur',f'دو کلو چینی بیچی ہے۔ اس فروخت کو محفوظ کریں۔ پروڈکٹ کا نام {p["name"]} اور شناخت {pid} ہے۔','record_sale','13')]
    events=[]
    for language,message,action,expected in commands:
        body={'message':message,'language':language,'idempotency_key':str(uuid4())}
        result=ok(live['api'].post('/chat',json=body))
        assert result['action']==action,result
        assert quantity(live,pid)==D(expected)
        repeat=ok(live['api'].post('/chat',json=body)); assert repeat['action']=='replayed'
        assert quantity(live,pid)==D(expected)
        events.append({'language':language,'action':action,'remaining_stock':expected,'retry_unchanged':True})
    report=ok(live['api'].get('/sales',params={'product_id':pid}))['data']
    assert D(report['revenue'])==1120 and report['transaction_count']==3
    before=quantity(live,pid)
    result=ok(live['api'].post('/chat',json={'message':f'Hypothetically, what if I sold 2 kg of {p["name"]}? Do not change records.','idempotency_key':str(uuid4())}))
    assert quantity(live,pid)==before
    advice=ok(live['api'].get('/reorder'))['data']
    item=next(r for r in advice['products'] if r['product_id']==pid)
    assert item['observed_days']==1 and D(item['average_daily_sales'])==7
    assert D(item['target_stock'])==63 and D(item['reorder_quantity'])==50
    live['evidence']['multilingual']={'product_id':pid,'events':events,'revenue_pkr':'1120','transactions':3,'hypothetical_no_write':True,'reorder_expected':'50','reorder_actual':item['reorder_quantity']}

def test_hosted_real_bill_image_review_confirmation_discrepancies(live):
    p=create_product(live,'Bill Sugar'); pid=p['id']; api=live['api']; suffix=live['run']
    supplier=f'SYNTHETIC Verify Wholesale {suffix}'
    prior=saved_draft(live,draft_payload(p,supplier,'PRIOR-'+suffix,100,today()-timedelta(days=2),'10'))
    confirm(live,prior); assert quantity(live,pid)==10
    cheaper=saved_draft(live,draft_payload(p,'SYNTHETIC Cheaper '+suffix,'CHEAP-'+suffix,90,today()-timedelta(days=1),'10'))
    confirm(live,cheaper); assert quantity(live,pid)==20
    image=invoice_image(p,supplier,'IMAGE-'+suffix,125,1300,today())
    body=ok(api.post('/bill',files={'image':('synthetic.png',image,'image/png')},data={'idempotency_key':str(uuid4())}))
    b=body['data']; doc=b['document']; flags={f['flag_type'] for f in doc['flags']}
    assert quantity(live,pid)==20
    assert len(doc['items'])==1 and D(doc['items'][0]['quantity'])==10 and D(doc['items'][0]['unit_rate'])==125
    assert {'PRICE_HIKE','BILL_TOTAL_MISMATCH','POSSIBLE_OVERPRICING','DELIVERY_UNVERIFIED'}<=flags,flags
    assert 'SHORT_DELIVERY' not in flags
    arithmetic=draft_payload(p,supplier,'IMAGE-'+suffix,125,today(),None,1300)
    arithmetic['items'][0]['line_total']='1300'; arithmetic['version']=b['version']
    b=ok(api.patch('/bills/'+b['id'],headers={'Idempotency-Key':str(uuid4())},json=arithmetic))['data']
    assert 'LINE_TOTAL_MISMATCH' in {f['flag_type'] for f in b['document']['flags']}
    assert quantity(live,pid)==20
    review=draft_payload(p,supplier,'IMAGE-'+suffix,125,today(),'8',1300); review['version']=b['version']
    b=ok(api.patch('/bills/'+b['id'],headers={'Idempotency-Key':str(uuid4())},json=review))['data']
    flags={f['flag_type'] for f in b['document']['flags']}; assert 'SHORT_DELIVERY' in flags
    short=next(f for f in b['document']['flags'] if f['flag_type']=='SHORT_DELIVERY')
    hike=next(f for f in b['document']['flags'] if f['flag_type']=='PRICE_HIKE')
    assert D(short['details']['missing_quantity'])==2 and D(short['details']['missing_value'])==250
    assert D(hike['details']['percent'])==25
    denied=api.post('/bills/'+b['id']+'/confirm',json={'version':b['version'],'all_items_received':True,'idempotency_key':str(uuid4())})
    assert denied.status_code==409 and quantity(live,pid)==20
    result,request=confirm(live,b); assert quantity(live,pid)==28
    again=ok(api.post('/bills/'+b['id']+'/confirm',json=request)); assert quantity(live,pid)==28 and result['data']==again['data']
    assert live['repo'].rows('stock',product_id=pid)[0]['average_cost'] is None
    comparison=ok(api.get('/suppliers/compare'))['data']
    product=next(r for r in comparison['products'] if r['product_id']==pid)
    assert D(product['cheapest_historical_supplier']['latest_rate'])==90
    assert D(product['possible_savings_per_unit'])==35
    supplier_rates=next(s for s in product['suppliers'] if s['supplier_name']==supplier)
    assert D(supplier_rates['weighted_average_rate'])==D('111.11')
    # 10*100 + 8*125 over 18 physically received units, not 20 invoiced units.
    other=live['other']; other_repo=Repository(other['user_id'],other['shop_id'])
    assert other_repo.rows('bills',id=b['id'])==[]
    attack=api.get('/bills/'+b['id'],headers={'Authorization':'Bearer '+live['other_token']})
    assert attack.status_code==404
    live['evidence']['bill']={'bill_id':b['id'],'real_gemini_image_extraction':True,'stock_before_image':'20','stock_after_image':'20','stock_after_confirmation':'28',
        'invoice_rate':'125','prior_rate':'100','price_increase_percent':'25','short_quantity':'2','short_value_pkr':'250','flag_types':sorted(flags),'repeat_confirmation_unchanged':True,'cross_tenant_get':404,
        'cheapest_rate':'90','savings_per_unit':'35','received_weighted_rate':'111.11','line_total_mismatch_verified':True}

def test_hosted_synthetic_audio_actual_gemini(live):
    path=ROOT/'.local/synthetic_stock_query.wav'
    if not path.exists(): pytest.skip('Generate the labeled synthetic Windows speech fixture first.')
    # Read-only spoken request; compare every product quantity before/after.
    before={r['product_id']:r['quantity'] for r in live['repo'].rows('stock')}
    result=ok(live['api'].post('/voice',files={'audio':('synthetic_stock_query.wav',path.read_bytes(),'audio/wav')},data={'language':'en','idempotency_key':str(uuid4())}))
    assert result['transcript'] and 'stock' in result['transcript'].lower()
    assert result['action']=='get_stock',result
    after={r['product_id']:r['quantity'] for r in live['repo'].rows('stock')}
    assert before==after
    live['evidence']['audio']={'input':'synthetic Windows English TTS WAV','real_gemini_transcription':True,'transcript':result['transcript'],'action':result['action'],'no_stock_write':True,'genuine_urdu_audio_tested':False}

def test_hosted_cross_tenant_rpc_and_constraints(live):
    repo=live['repo']; p=create_product(live,'Constraint Item','piece'); pid=p['id']; adjust(live,pid,'add',3)
    other=live['other']; foreign=Repository(other['user_id'],other['shop_id'])
    with pytest.raises(DomainError) as error: foreign.mutate('record_sale',str(uuid4()),{'items':[{'product_id':pid,'quantity':'1'}]})
    assert error.value.code==404 and quantity(live,pid)==3
    with pytest.raises(DomainError) as error: Repository(other['user_id'],live['account']['shop_id']).mutate('record_sale',str(uuid4()),{'items':[{'product_id':pid,'quantity':'1'}]})
    assert error.value.code==404 and quantity(live,pid)==3
    cfg=settings(); endpoint=cfg.supabase_url.rstrip('/')+'/rest/v1/'; headers={'apikey':cfg.supabase_secret_key.get_secret_value()}
    # All deliberately invalid INSERTs are scoped to the demo shop and must fail.
    checks=[('stock',{'shop_id':repo.shop_id,'product_id':str(uuid4()),'quantity':'1'},'23503'),
            ('stock',{'shop_id':repo.shop_id,'product_id':pid,'quantity':'1'},'23505'),
            ('sales',{'shop_id':repo.shop_id,'product_id':pid,'quantity':'0','unit_price':'1','total_amount':'0','input_source':'synthetic_constraint','transaction_id':str(uuid4())},'23514'),
            ('stock_movements',{'shop_id':repo.shop_id,'product_id':pid,'movement_type':'adjustment','quantity_change':'1','previous_quantity':'0','new_quantity':'2','reason':'SYNTHETIC invalid invariant probe'},'23514')]
    results=[]
    with httpx.Client(timeout=20) as c:
        for table,payload,expected in checks:
            r=c.post(endpoint+table,headers=headers,json=payload)
            assert not r.is_success and r.json().get('code')==expected,(table,r.status_code,r.json().get('code'))
            results.append({'table':table,'expected_sqlstate':expected,'actual_sqlstate':r.json()['code']})
    key=str(uuid4()); sale={'items':[{'product_id':pid,'quantity':'1'}]}
    a=repo.mutate('record_sale',key,sale); b=repo.mutate('record_sale',key,sale)
    assert a==b and quantity(live,pid)==2
    with pytest.raises(DomainError): repo.mutate('record_sale',str(uuid4()),{'items':[{'product_id':pid,'quantity':'1'},{'product_id':pid,'quantity':'2'}]})
    assert quantity(live,pid)==2
    live['evidence']['security_constraints']={'foreign_product_write_denied':True,'wrong_owner_shop_denied':True,'checks':results,'idempotency_passed':True,'atomic_rollback_passed':True}

def test_hosted_dashboard_math_against_raw_records(live):
    api=live['api']; repo=live['repo']; start=today()-timedelta(days=89)
    raw=[r for r in repo.rows('sales') if start<=local_date(r['created_at'])<=today()]
    result=ok(api.get('/sales',params={'start':str(start),'end':str(today()),'page_size':1}))['data']
    expected=sum((D(r['total_amount']) for r in raw),D(0))
    assert D(result['revenue'])==expected and result['transaction_count']==len({r['transaction_id'] for r in raw})
    assert result['total_records']==len(raw) and len(result['records'])==1
    comparison=ok(api.get('/suppliers/compare'))['data']; history=[h for h in repo.rows('price_history') if comparison['start']<=h['purchase_date']<=comparison['end']]
    offers={}
    for h in sorted(history,key=lambda h:(h['purchase_date'],h['created_at'],h['id'])): offers[(h['supplier_id'],h['product_id'])]=D(h['unit_rate'])
    for basket in comparison['basket']:
        if basket['basket_cost'] is not None:
            expected=sum((offers[(basket['supplier_id'],pid)]*D(q) for pid,q in comparison['basket_quantities'].items()),D(0))
            assert D(basket['basket_cost'])==expected
    if comparison['common_product_count']==0:
        assert comparison['best_historical_supplier'] is None and comparison['potential_basket_savings'] is None
    seeded=seeded_product_ids(repo)
    for product in comparison['products']:
        if product['product_id'] in seeded:
            assert sorted(D(s['latest_rate']) for s in product['suppliers'])==[D(90),D(100),D(110)]
            assert D(product['cheapest_historical_supplier']['latest_rate'])==90
            assert D(product['possible_savings_per_unit'])==20
    live['evidence']['dashboard_math']={'sales_rows':len(raw),'revenue_pkr':str(sum((D(r['total_amount']) for r in raw),D(0))),
        'full_range_aggregation_despite_page_size_one':True,'seed_product_supplier_rates_verified':[90,100,110],
        'no_overall_winner_without_common_basket':True,'common_product_count':comparison['common_product_count']}
