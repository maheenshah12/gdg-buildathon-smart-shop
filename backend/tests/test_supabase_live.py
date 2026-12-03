"""Explicit opt-in hosted tests, scoped to an authenticated dedicated demo shop."""
import os
from concurrent.futures import ThreadPoolExecutor
from uuid import uuid4
import pytest
from app.dependencies import authenticate
from app.database import Repository,admin_client,execute
from app.utils.core import DomainError

pytestmark=[pytest.mark.live,pytest.mark.skipif(os.environ.get('SMARTSHOP_LIVE_SUPABASE')!='1',reason='Hosted mutations require opt-in demo account.')]

def test_hosted_auth_rpc_concurrency_and_rollback():
    token=os.environ.get('SMARTSHOP_DEMO_ACCESS_TOKEN')
    if not token: pytest.skip('Dedicated authenticated demo token missing.')
    user=authenticate(token); shop=execute(admin_client().rpc('ensure_shop',{'p_user':user})); repo=Repository(user,shop['id'])
    suffix=str(uuid4()); key='live-'+suffix
    p=repo.mutate('create_product',key,{'name':'SYNTHETIC LIVE '+suffix,'normalized_name':'synthetic live '+suffix,'base_unit':'piece','selling_price':'50','category':'SYNTHETIC_TEST'})
    pid=p['id']; repo.mutate('update_stock',key,dict(product_id=pid,mode='add',quantity='3',reason='SYNTHETIC isolated live test'))
    def sell(k):
        try: return repo.mutate('record_sale',k,{'items':[{'product_id':pid,'quantity':'2'}]})
        except DomainError as e: return e.code
    with ThreadPoolExecutor(2) as pool: results=list(pool.map(sell,[str(uuid4()),str(uuid4())]))
    assert results.count(409)==1
    assert repo.rows('stock',product_id=pid)[0]['quantity']=='1.0000'
    with pytest.raises(DomainError): repo.mutate('record_sale',str(uuid4()),{'items':[{'product_id':pid,'quantity':'1'},{'product_id':pid,'quantity':'1'}]})
    assert repo.rows('stock',product_id=pid)[0]['quantity']=='1.0000'
    duplicate_key=str(uuid4())
    a=repo.mutate('record_sale',duplicate_key,{'items':[{'product_id':pid,'quantity':'1'}]})
    b=repo.mutate('record_sale',duplicate_key,{'items':[{'product_id':pid,'quantity':'1'}]})
    assert a==b and repo.rows('stock',product_id=pid)[0]['quantity']=='0.0000'
    # No deletion: records remain clearly labeled in the selected demo shop.
