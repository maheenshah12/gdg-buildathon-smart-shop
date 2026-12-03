from collections import defaultdict
from datetime import date, datetime, timedelta
from decimal import Decimal, ROUND_CEILING
from zoneinfo import ZoneInfo
from app.config import settings
from app.services.inventory import stock
from app.utils.core import decimal as D, money, today, DomainError

def period(start=None,end=None,month=None,days=30):
    if month:
        if start or end: raise DomainError('Use month or date range, not both.')
        try:
            start=date.fromisoformat(month+'-01')
            end=(start.replace(day=28)+timedelta(days=4)).replace(day=1)-timedelta(days=1)
        except ValueError: raise DomainError('Month must use YYYY-MM.') from None
    end=end or today(); start=start or end-timedelta(days=days-1)
    if start>end or (end-start).days>366: raise DomainError('Invalid date range; maximum 367 calendar days.')
    return start,end

def local_date(timestamp):
    return datetime.fromisoformat(timestamp.replace('Z','+00:00')).astimezone(ZoneInfo(settings().business_timezone)).date()

def sales(repo,start=None,end=None,product_id=None,page=1,page_size=50):
    start,end=period(start,end,days=1)
    catalog={p['id']:p for p in repo.rows('products')}
    rows=[s for s in repo.rows('sales') if start<=local_date(s['created_at'])<=end and (not product_id or s['product_id']==str(product_id))]
    rows.sort(key=lambda x:(x['created_at'],x['id']),reverse=True)
    revenue=Decimal(0); known_revenue=Decimal(0); profit=Decimal(0); known_count=0
    units=defaultdict(Decimal); top=defaultdict(lambda:{'quantity':Decimal(0),'revenue':Decimal(0)}); daily=defaultdict(Decimal)
    for row in rows:
        amount=D(row['total_amount']); q=D(row['quantity']); p=catalog[row['product_id']]
        revenue+=amount; units[p['base_unit']]+=q
        daily[str(local_date(row['created_at']))]+=amount
        top[p['id']]['quantity']+=q; top[p['id']]['revenue']+=amount
        if row['cost_at_sale'] is not None:
            profit+=amount-q*D(row['cost_at_sale']); known_revenue+=amount; known_count+=1
    return dict(start=str(start),end=str(end),currency='PKR',records=rows[(page-1)*page_size:page*page_size],page=page,page_size=page_size,total_records=len(rows),
        revenue=money(revenue),transaction_count=len({r['transaction_id'] for r in rows}),quantities_by_unit=dict(units),
        estimated_gross_profit_known_costs=money(profit) if known_count else None,cost_coverage=dict(known_lines=known_count,total_lines=len(rows),known_revenue=money(known_revenue),complete=known_count==len(rows)),
        top_products=[dict(product_id=k,name=catalog[k]['name'],unit=catalog[k]['base_unit'],**v) for k,v in sorted(top.items(),key=lambda kv:kv[1]['revenue'],reverse=True)],
        daily_revenue=[{'date':str(start+timedelta(days=i)),'revenue':money(daily[str(start+timedelta(days=i))])} for i in range((end-start).days+1)])

def compare(repo,start=None,end=None,month=None):
    start,end=period(start,end,month,settings().supplier_lookback_days)
    catalog={p['id']:p for p in repo.rows('products')}; suppliers={s['id']:s for s in repo.rows('suppliers')}
    history=[h for h in repo.rows('price_history') if start<=date.fromisoformat(h['purchase_date'])<=end]
    grouped=defaultdict(list)
    for h in history: grouped[(h['product_id'],h['supplier_id'])].append(h)
    byproduct=defaultdict(list); supplier_products=defaultdict(set)
    for (pid,sid),rows in grouped.items():
        rows.sort(key=lambda r:(r['purchase_date'],r['created_at'],r['id']))
        rates=[D(r['unit_rate']) for r in rows]; q=sum((D(r['purchase_quantity']) for r in rows),Decimal(0))
        weighted=sum((D(r['unit_rate'])*D(r['purchase_quantity']) for r in rows),Decimal(0))/q if q else None
        supplier_products[sid].add(pid)
        byproduct[pid].append(dict(supplier_id=sid,supplier_name=suppliers[sid]['name'],latest_rate=rates[-1],latest_date=rows[-1]['purchase_date'],
            min_rate=min(rates),max_rate=max(rates),weighted_average_rate=money(weighted) if weighted is not None else None,
            purchase_quantity=q,purchase_count=len(rows),trend_percent=(rates[-1]-rates[0])/rates[0]*100 if rates[0]>0 and len(rows)>1 else None))
    products=[]
    for pid,offers in byproduct.items():
        offers.sort(key=lambda o:(o['latest_rate'],o['supplier_id']))
        products.append(dict(product_id=pid,name=catalog[pid]['name'],unit=catalog[pid]['base_unit'],suppliers=offers,
            cheapest_historical_supplier=offers[0],possible_savings_per_unit=max(o['latest_rate'] for o in offers)-offers[0]['latest_rate']))
    common=set.intersection(*supplier_products.values()) if len(supplier_products)>=2 else set()
    union=set.union(*supplier_products.values()) if supplier_products else set()
    basket=[]
    for sid,pids in supplier_products.items():
        cost=sum((next(o['latest_rate'] for o in byproduct[pid] if o['supplier_id']==sid) for pid in common),Decimal(0)) if common else None
        basket.append(dict(supplier_id=sid,supplier_name=suppliers[sid]['name'],basket_cost=money(cost) if cost is not None else None,missing_products=sorted(union-pids)))
    basket.sort(key=lambda b:(b['basket_cost'] if b['basket_cost'] is not None else Decimal('Infinity'),b['supplier_id']))
    return dict(start=str(start),end=str(end),historical_only=True,quantity_basis='actual received quantities',price_basis='latest observed normalized unit rate',products=products,
        basket_quantities={pid:'1' for pid in sorted(common)},basket=basket,common_product_count=len(common),observed_product_count=len(union),
        best_historical_supplier=basket[0]['supplier_id'] if common else None,
        potential_basket_savings=basket[-1]['basket_cost']-basket[0]['basket_cost'] if common else None,
        limitation='Recorded purchases are not live quotations. Basket uses one base unit per common product; ties are not exclusive winners.')

def reorder(repo):
    cfg=settings(); end=today(); start=end-timedelta(days=cfg.sales_lookback_days-1)
    totals=defaultdict(Decimal)
    for s in repo.rows('sales'):
        if start<=local_date(s['created_at'])<=end: totals[s['product_id']]+=D(s['quantity'])
    offers={p['product_id']:p['cheapest_historical_supplier'] for p in compare(repo)['products']}
    output=[]
    for p in stock(repo):
        days=max(1,min(cfg.sales_lookback_days,(end-local_date(p['created_at'])).days+1))
        q=D(p['quantity']); threshold=D(p['low_stock_threshold']); velocity=totals[p['id']]/days
        remaining=q/velocity if velocity else None
        target=velocity*(cfg.reorder_coverage_days+cfg.safety_stock_days)
        recommendation=max(Decimal(0),(target if velocity else threshold)-q)
        increment=D(p['pack_size']) if p.get('pack_size') else Decimal(1) if p['base_unit'] in ('piece','packet') else Decimal('.001')
        recommendation=(recommendation/increment).to_integral_value(rounding=ROUND_CEILING)*increment
        urgency='critical' if q==0 else 'high' if remaining is not None and remaining<=cfg.safety_stock_days else 'medium' if q<=threshold or (remaining is not None and remaining<=cfg.reorder_coverage_days) else 'low'
        supplier=offers.get(p['id'])
        output.append(dict(product_id=p['id'],name=p['name'],unit=p['base_unit'],current_stock=q,observed_days=days,average_daily_sales=velocity,
            days_remaining=remaining,target_stock=target,reorder_quantity=recommendation,urgency=urgency,historical_supplier=supplier,
            estimated_cost=money(recommendation*supplier['latest_rate']) if supplier else None,
            limitation='No recorded sales: threshold suggestion only; demand is unknown.' if not velocity else 'Limited history.' if days<cfg.sales_lookback_days else 'Based on recorded calendar-day sales, including zero-sale days.'))
    return dict(lookback_days=cfg.sales_lookback_days,coverage_days=cfg.reorder_coverage_days,safety_stock_days=cfg.safety_stock_days,products=output)
