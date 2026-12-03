import os
from copy import deepcopy
from uuid import uuid4
from datetime import datetime, timezone
import pytest

PID=str(uuid4()); PID2=str(uuid4()); SID=str(uuid4())

@pytest.fixture
def catalog():
    return [dict(id=PID,name='Sugar',normalized_name='sugar',aliases=['Cheeni','Chini','چینی'],base_unit='kg',selling_price='160',pack_size=None,category='Staples',brand=None,created_at='2026-09-01T00:00:00+00:00'),
            dict(id=PID2,name='Pepsi 250 ml',normalized_name='pepsi 250 ml',aliases=['Pepsi'],base_unit='piece',selling_price='60',pack_size='24',category='Drinks',brand='Pepsi',created_at='2026-09-01T00:00:00+00:00')]

class ReadRepo:
    def __init__(self,data): self.data=data; self.writes=[]; self.receipt=None
    def rows(self,table,**filters): return deepcopy([r for r in self.data.get(table,[]) if all(str(r.get(k))==str(v) for k,v in filters.items())])
    def one(self,table,ident):
        from app.utils.core import DomainError
        rows=self.rows(table,id=ident)
        if not rows: raise DomainError('Resource not found.',404)
        return rows[0]
    def agent_replay(self,key,h): return self.receipt
    def mutate(self,*args): self.writes.append(args); return {'transaction_id':'test-only','total_pkr':'320.00'}

class SQLRepo:
    """Test adapter around actual local PostgreSQL, never used by application runtime."""
    def __init__(self,pg): self.pg=pg
    def rows(self,table,**filters):
        from psycopg import sql
        statement=sql.SQL('select to_jsonb(t) from public.{} t where shop_id=%s').format(sql.Identifier(table))
        values=[self.pg.shop]
        for key,value in filters.items():
            statement+=sql.SQL(' and {}::text=%s').format(sql.Identifier(key)); values.append(str(value))
        return [r[0] for r in self.pg.con.execute(statement,values).fetchall()]
    def one(self,table,ident):
        from app.utils.core import DomainError
        rows=self.rows(table,id=ident)
        if not rows: raise DomainError('Resource not found.',404)
        return rows[0]
    def mutate(self,operation,key,payload):
        from psycopg import Error
        from app.database import database_error
        try: return self.pg.rpc(operation,payload,key)
        except Error as e: raise database_error(e.sqlstate) from None
    def agent_replay(self,key,request_hash):
        from app.utils.core import DomainError
        rows=self.rows('idempotency_keys',operation='agent',idempotency_key=key)
        if not rows: return None
        if rows[0]['request_hash']!=request_hash: raise DomainError('Key conflict',409)
        return rows[0]['response_data']

@pytest.fixture
def repo(catalog):
    return ReadRepo({'products':catalog,'stock':[dict(id=str(uuid4()),product_id=p['id'],quantity='10',average_cost='100',low_stock_threshold='5') for p in catalog], 'suppliers':[dict(id=SID,name='Synthetic Wholesale',normalized_name='synthetic wholesale')]})

@pytest.fixture
def pg():
    if not os.environ.get('SMARTSHOP_TEST_DSN'): pytest.skip('Set SMARTSHOP_TEST_DSN for isolated PostgreSQL tests.')
    import psycopg
    dsn=os.environ['SMARTSHOP_TEST_DSN']
    params=psycopg.conninfo.conninfo_to_dict(dsn)
    if params.get('host') not in ('localhost','127.0.0.1') or params.get('dbname')!='smartshop_test': pytest.fail('Postgres tests require isolated localhost smartshop_test database.')
    con=psycopg.connect(dsn,autocommit=True)
    user=str(uuid4()); con.execute('insert into auth.users(id) values(%s)',(user,))
    shop=con.execute('select public.ensure_shop(%s)',(user,)).fetchone()[0]['id']
    class DB:
        def __init__(self): self.con=con; self.user=user; self.shop=shop; self.dsn=dsn
        def rpc(self,op,payload,key=None,user_id=None,shop_id=None):
            from psycopg.types.json import Jsonb
            from app.utils.core import json_safe
            return con.execute('select public.shop_execute(%s,%s,%s,%s,%s)',(user_id or user,shop_id or shop,op,key or str(uuid4()),Jsonb(json_safe(payload)))).fetchone()[0]
        def product(self,name='Sugar',unit='kg',price='160'):
            return self.rpc('create_product',dict(name=name,normalized_name=name.lower(),aliases=['Cheeni','چینی'],base_unit=unit,selling_price=price,low_stock_threshold='5'))['id']
        def stock(self,pid): return con.execute('select quantity,average_cost from public.stock where shop_id=%s and product_id=%s',(shop,pid)).fetchone()
        def add(self,pid,q='10',mode='add'): return self.rpc('update_stock',dict(product_id=pid,mode=mode,quantity=q,reason='Test setup'))
    yield DB()
    # Leave isolated evidence; never remove real records or reset a shared database.
    con.close()
