"""HTTP business flow with real PostgreSQL; only the extraction AI boundary is mocked."""
from uuid import uuid4
import pytest
from fastapi.testclient import TestClient
from conftest import SQLRepo
from app.main import app
from app.dependencies import context,Context
from app.schemas.models import BillDraft
from app.config import ROOT
from app.utils.core import today

pytestmark=pytest.mark.postgres

def test_product_bill_review_confirm_http(pg,monkeypatch):
    from app.routes import api
    repo=SQLRepo(pg)
    app.dependency_overrides[context]=lambda:Context(pg.user,{'id':pg.shop},repo)
    client=TestClient(app)
    try:
        r=client.post('/products',headers={'Idempotency-Key':str(uuid4())},json={'name':'Sugar','base_unit':'kg','selling_price':'160'})
        assert r.status_code==201,r.text
        pid=r.json()['data']['id']; assert r.json()['data']['selling_price']=='160.0000'
        extracted=BillDraft(supplier_name='Synthetic Supplier',invoice_number='HTTP-1',invoice_date=today(),declared_total='1000',subtotal='1000',discount=0,tax=0,other_charges=0,
            items=[{'raw_product_name':'Sugar','quantity':10,'unit':'kg','unit_rate':100,'line_total':1000}])
        monkeypatch.setattr(api.Gemini,'read_bill',lambda *args:extracted)
        image=(ROOT/'tests/fixtures/synthetic_bill_clean.png').read_bytes()
        r=client.post('/bill',files={'image':('bill.png',image,'image/png')})
        assert r.status_code==200,r.text
        bill=r.json()['data']; assert bill['status']=='pending_review' and pg.stock(pid)[0]==0
        bid=bill['id']
        r=client.post(f'/bills/{bid}/confirm',json={'version':1,'idempotency_key':str(uuid4())})
        assert r.status_code==422 and pg.stock(pid)[0]==0
        review=extracted.model_dump(mode='json'); review['version']=1; review['items'][0]['received_quantity']='8'
        r=client.patch(f'/bills/{bid}',headers={'Idempotency-Key':str(uuid4())},json=review)
        assert r.status_code==200,r.text
        assert r.json()['data']['version']==2
        body={'version':2,'all_items_received':True,'idempotency_key':str(uuid4())}
        assert client.post(f'/bills/{bid}/confirm',json=body).status_code==409
        body['acknowledge_financial_warnings']=True
        r=client.post(f'/bills/{bid}/confirm',json=body)
        assert r.status_code==200,r.text
        assert pg.stock(pid)[0]==8 and pg.stock(pid)[1] is None
        assert client.post(f'/bills/{bid}/confirm',json=body).status_code==200 and pg.stock(pid)[0]==8
        from decimal import Decimal
        r=client.get('/stock'); assert r.status_code==200 and Decimal(r.json()['data'][0]['quantity'])==8
    finally:
        app.dependency_overrides.clear()
