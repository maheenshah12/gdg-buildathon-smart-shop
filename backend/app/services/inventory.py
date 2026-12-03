from difflib import SequenceMatcher
import re
from decimal import Decimal, ROUND_HALF_UP
from app.utils.core import normalize, decimal, DomainError, Clarification

UNIT_ALIASES = {'kilo':'kg','kilogram':'kg','kilograms':'kg','کلو':'kg','gram':'g','grams':'g','گرام':'g',
 'l':'L','liter':'L','litre':'L','liters':'L','لیٹر':'L','milliliter':'ml','milliliters':'ml',
 'pieces':'piece','pcs':'piece','bottle':'piece','bottles':'piece','بوتل':'piece','packets':'packet','pack':'packet',
 'cartons':'carton','box':'carton','درجن':'dozen','dozens':'dozen'}

def unit_name(unit):
    return UNIT_ALIASES.get(normalize(unit),normalize(unit))

def quantity_in_base(quantity, unit, product, pack_size=None):
    q=decimal(quantity); unit=unit_name(unit); base=product['base_unit']
    if unit==base: factor=Decimal(1)
    elif (unit,base) in [('g','kg'),('ml','L')]: factor=Decimal('.001')
    elif unit=='dozen' and base in ('piece','packet'): factor=Decimal(12)
    elif unit=='carton' and (pack_size or product.get('pack_size')): factor=decimal(pack_size or product['pack_size'])
    else: raise Clarification('Specify a compatible unit or explicit carton pack size.',data={'base_unit':base,'unit':unit})
    result=q*factor
    if not result.is_finite() or result<0 or result!=result.quantize(Decimal('.0001')):
        raise DomainError('Quantity must be nonnegative and precise to at most four base-unit decimals.')
    if base in ('piece','packet') and result!=result.to_integral_value(): raise DomainError('Pieces and packets must be whole quantities.')
    return result,factor

def match_product(products, product_id=None, name=None):
    if product_id:
        matches=[p for p in products if p['id']==str(product_id)]
        if not matches: raise DomainError('Product not found.',404)
        return matches[0]
    if not name: raise Clarification('Which product?',data={'missing_fields':['product_id or name']})
    needle=normalize(name)
    exact=[p for p in products if needle in [normalize(p['name']),*[normalize(a) for a in p.get('aliases',[])]]]
    if len(exact)==1: return exact[0]
    candidates=exact or [p for p in products if needle in normalize(p['name'])]
    if not candidates:
        # Fuzzy suggestions never execute; package digits must agree.
        candidates=[p for p in products if re.findall(r'\d+(?:\.\d+)?',needle)==re.findall(r'\d+(?:\.\d+)?',normalize(p['name'])) and SequenceMatcher(None,needle,normalize(p['name'])).ratio()>=.75]
    raise Clarification('Choose the exact product, including package size.' if candidates else 'Product not found. Create it explicitly before selling.',
        data={'options':[{'product_id':p['id'],'name':p['name'],'unit':p['base_unit']} for p in candidates], 'missing_fields':['product_id']})

def products(repo): return repo.rows('products')

def stock(repo,search=None,category=None,low_stock=False):
    stocks={s['product_id']:s for s in repo.rows('stock')}
    result=[]
    for p in products(repo):
        s=stocks.get(p['id'])
        if not s: continue
        q=decimal(s['quantity']); threshold=decimal(s['low_stock_threshold'])
        status='out_of_stock' if q==0 else 'low_stock' if q<=threshold else 'in_stock'
        if search and normalize(search) not in normalize(' '.join([p['name'],*p.get('aliases',[])])): continue
        if category and p['category']!=category: continue
        if low_stock and status=='in_stock': continue
        result.append({**p,**{k:s[k] for k in ['quantity','average_cost','low_stock_threshold']},'status':status})
    return result

def prepare_sale(repo,sale):
    catalog=products(repo); output=[]
    for it in sale.items:
        p=match_product(catalog,it.product_id,it.name)
        q,f=quantity_in_base(it.quantity,it.unit,p)
        price=it.unit_price/f if it.unit_price is not None else p['selling_price']
        if price is None: raise Clarification('Specify the selling price.',data={'product_id':p['id'],'missing_fields':['unit_price']})
        output.append({'product_id':p['id'],'quantity':q,'unit_price':decimal(price).quantize(Decimal('.0001'),rounding=ROUND_HALF_UP)})
    return {'items':output}

def prepare_adjustment(repo,a):
    p=match_product(products(repo),a.product_id,a.name)
    data=a.model_dump(exclude={'name','unit'})
    data['product_id']=p['id']
    if a.mode!='price': data['quantity']=quantity_in_base(a.quantity,a.unit,p)[0]
    return data

def product_payload(p):
    d=p.model_dump(exclude_unset=True)
    if d.get('name'): d['normalized_name']=normalize(d['name'])
    return d
