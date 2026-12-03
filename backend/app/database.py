from functools import lru_cache
import httpx
from supabase import create_client, ClientOptions
from postgrest.exceptions import APIError
from app.config import settings
from app.utils.core import DomainError, json_safe

@lru_cache
def admin_client():
    s = settings()
    if not s.supabase_url or not s.supabase_secret_key.get_secret_value():
        raise DomainError('Supabase server configuration is incomplete.', 503)
    return create_client(s.supabase_url, s.supabase_secret_key.get_secret_value(), options=ClientOptions(
        auto_refresh_token=False, persist_session=False, postgrest_client_timeout=20, postgrest_client_retry=False))

# Cast NUMERIC at the PostgREST boundary, before JSON float parsing can lose precision.
SELECTS={
 'products':'id,shop_id,name,normalized_name,aliases,category,brand,base_unit,pack_size::text,selling_price::text,created_at,updated_at',
 'stock':'id,shop_id,product_id,quantity::text,average_cost::text,low_stock_threshold::text,updated_at',
 'sales':'id,shop_id,product_id,quantity::text,unit_price::text,total_amount::text,cost_at_sale::text,input_source,transaction_id,created_at',
 'bills':'id,shop_id,supplier_id,supplier_name,invoice_number,invoice_date,declared_total::text,calculated_total::text,subtotal::text,discount::text,tax::text,other_charges::text,status,extraction_warnings,image_hash,version,document,confirmation_result,created_at,updated_at,confirmed_at',
 'price_history':'id,shop_id,product_id,supplier_id,bill_item_id,unit_rate::text,purchase_quantity::text,purchase_date,created_at',
}

def database_error(code):
    known = {'PT404': (404,'Resource not found.'), 'PT409': (409,'Conflict: stock, version, invoice identity, financial acknowledgment or retry key.'),
                 'PT422': (422,'Invalid or incomplete transaction fields.'), '23505': (409,'Duplicate record.'),
                 '23503': (422,'Invalid product or supplier reference.'), '23514': (422,'Business constraint failed.')}
    status, message = known.get(str(code), (503, 'Database unavailable or migrations are not installed.'))
    return DomainError(message,status)

def execute(query):
    try: return query.execute().data
    except APIError as e:
        raise database_error(e.code) from None
    except (httpx.HTTPError, TimeoutError):
        raise DomainError('Database unavailable; retry with the same idempotency key.',503) from None

class Repository:
    def __init__(self, user_id, shop_id, client=None):
        self.user_id, self.shop_id = str(user_id), str(shop_id)
        self.client = client or admin_client()

    def rows(self, table, **filters):
        # Exhaust pagination; never silently calculate reports from PostgREST's first 1000 rows.
        result = []
        for start in range(0, 100000, 500):
            query = self.client.table(table).select(SELECTS.get(table,'*')).eq('shop_id', self.shop_id).order('id')
            for key,value in filters.items(): query = query.eq(key,str(value))
            page = execute(query.range(start,start+499))
            result.extend(page)
            if len(page)<500: return result
        raise DomainError('Report exceeds the supported dataset size; narrow the query.',422)

    def one(self, table, ident):
        rows = self.rows(table,id=ident)
        if not rows: raise DomainError('Resource not found.',404)
        return rows[0]

    def mutate(self, operation, key, payload):
        return execute(self.client.rpc('shop_execute',dict(p_user=self.user_id,p_shop=self.shop_id,
            p_operation=operation,p_key=key,p_payload=json_safe(payload))))

    def agent_replay(self, key, request_hash):
        rows=self.rows('idempotency_keys',operation='agent',idempotency_key=key)
        if not rows: return None
        if rows[0]['request_hash'] != request_hash: raise DomainError('Idempotency key reused with different input.',409)
        return rows[0]['response_data']
