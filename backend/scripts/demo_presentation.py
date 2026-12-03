"""Natural display names for illustrative shops; never seed or alter financial data.

The historical seed RPC remains unchanged. seed_demo.py calls this after that
RPC, while --apply below only updates existing presentation fields in place.
"""
import argparse
from collections import Counter
import hashlib
import json
from pathlib import Path
import re

from app.utils.core import normalize

TABLES = ('shops', 'products', 'stock', 'sales', 'suppliers', 'bills', 'bill_items',
          'price_history', 'stock_movements', 'bill_flags', 'agent_actions', 'idempotency_keys')
LABEL = re.compile(r"(?:^|[\W_])(?:synthetic|demo|test|sample|verify)(?=$|[\W_])|ڈیمو", re.I)
CORE_ALIASES = {
    'Sugar': ['Cheeni', 'Chini', 'چینی'], 'Rice': ['Chawal', 'چاول'],
    'Flour': ['Atta', 'آٹا'], 'Cooking Oil': ['Cooking oil', 'Tail', 'تیل'],
    'Lentils': ['Daal', 'دال'], 'Chickpeas': ['Chana', 'چنا'],
    'Salt': ['Namak', 'نمک'], 'Tea': ['Chai', 'چائے'],
    'Milk': ['Doodh', 'دودھ'], 'Eggs': ['Anday', 'انڈے'],
    'Yogurt': ['Dahi', 'دہی'], 'Soap': ['Sabun', 'صابن'],
}
CATEGORIES = {
    'Sugar': 'Staples', 'Rice': 'Staples', 'Flour': 'Staples', 'Cooking Oil': 'Staples',
    'Lentils': 'Pulses', 'Chickpeas': 'Pulses', 'Salt': 'Spices & Seasonings',
    'Spices': 'Spices & Seasonings', 'Tea': 'Tea & Coffee', 'Coffee': 'Tea & Coffee',
    'Milk': 'Dairy & Eggs', 'Eggs': 'Dairy & Eggs', 'Butter': 'Dairy & Eggs',
    'Yogurt': 'Dairy & Eggs', 'Bread': 'Bakery', 'Biscuits': 'Snacks', 'Noodles': 'Snacks',
    'Shampoo': 'Personal Care', 'Soap': 'Personal Care', 'Toothpaste': 'Personal Care',
    'Detergent': 'Household',
}
ALLOWED = {'shops': {'name'}, 'products': {'name', 'normalized_name', 'aliases', 'category'},
           'suppliers': {'name', 'normalized_name'},
           'bills': {'supplier_name', 'document', 'confirmation_result'},
           'bill_items': {'raw_product_name'}, 'bill_flags': {'message', 'details'}}


def fingerprint(value):
    return hashlib.sha256(json.dumps(value, sort_keys=True, ensure_ascii=False,
                                     separators=(',', ':'), default=str).encode()).hexdigest()


def snapshot(client, shop_id):
    result = {}
    for table in TABLES:
        rows = []
        for offset in range(0, 100000, 500):
            query = client.table(table).select('*').eq('id' if table == 'shops' else 'shop_id', shop_id)
            page = query.order('id').range(offset, offset + 499).execute().data
            rows.extend(page)
            if len(page) < 500:
                break
        else:
            raise RuntimeError('Snapshot exceeds supported pagination')
        result[table] = rows
    return result


def _category(name):
    if name in ('Tissue Box', 'Matchbox', 'Dishwashing Bar', 'Scrub Sponge'): return 'Household'
    if name in ('Green Tea Pack', 'Black Tea Pack', 'Tea Whitener Pack'): return 'Tea & Coffee'
    if 'sugar' in name.lower() or name == 'Shakkar': return 'Staples'
    if any(w in name for w in ('Pepsi', 'Water', 'Juice')): return 'Beverages'
    return CATEGORIES.get(name, 'Grocery')


def _clean_message(text):
    return re.sub(r'^\s*(?:SYNTHETIC\s*:\s*)+', '', text, flags=re.I)


def plan_cleanup(data):
    """Return exact, field-scoped edits; reject duplicate names or aliases first."""
    products = sorted(data['products'], key=lambda row: row['id'])
    suppliers = sorted(data['suppliers'], key=lambda row: row['id'])
    replacements = {}
    changes = []
    pools = {
        'bill_sugar': iter(['Brown Sugar', 'Icing Sugar', 'Caster Sugar', 'Powdered Sugar', 'Shakkar', 'Demerara Sugar']),
        'sugar': iter(['Fine Sugar', 'Coarse Sugar', 'Cane Sugar', 'White Sugar']),
        'constraint': iter(['Tissue Box', 'Matchbox', 'Dishwashing Bar', 'Scrub Sponge']),
        'live': iter(['Green Tea Pack', 'Black Tea Pack', 'Tea Whitener Pack']),
    }
    product_names = {}
    final_products = []
    for row in products:
        old = row['name']
        name = old
        if old.startswith('SYNTHETIC DEMO '): name = old[len('SYNTHETIC DEMO '):]
        elif old.startswith('SYNTHETIC VERIFY Bill Sugar '): name = next(pools['bill_sugar'])
        elif old.startswith('SYNTHETIC VERIFY Sugar '): name = next(pools['sugar'])
        elif old.startswith('SYNTHETIC VERIFY Constraint Item '): name = next(pools['constraint'])
        elif old.startswith('SYNTHETIC LIVE '): name = next(pools['live'])
        elif LABEL.search(old):
            raise ValueError('Unrecognized product label; review the naming plan before applying')
        aliases = [alias for alias in row.get('aliases', []) if not LABEL.search(alias)]
        aliases += CORE_ALIASES.get(name, [])
        aliases = list({normalize(alias): alias for alias in aliases}.values())
        values = dict(name=name, normalized_name=normalize(name), aliases=aliases,
                      category=_category(name) if LABEL.search(row.get('category') or '') else row.get('category'))
        product_names[row['id']] = name
        final_products.append({**row, **values})
        replacements[old] = name
        patch = {key: value for key, value in values.items() if row.get(key) != value}
        if patch: changes.append({'table': 'products', 'id': row['id'], 'patch': patch})
    for field in ('name', 'normalized_name'):
        names = [normalize(row[field]) for row in final_products]
        if len(set(names)) != len(names): raise ValueError('Product name collision')
    alias_owners = {}
    for row in final_products:
        for alias in [row['name'], *row['aliases']]:
            key = normalize(alias)
            if key in alias_owners and alias_owners[key] != row['id']:
                raise ValueError('Product alias collision')
            alias_owners[key] = row['id']

    extra_suppliers = iter(['Al-Madina Wholesale', 'Rehman Traders', 'Bismillah Distributors',
                            'Al-Falah Traders', 'Saeed Brothers', 'Pak Grocery Supply',
                            'Iqbal Wholesale', 'Karachi Cash & Carry', 'Lahore Grocery Traders',
                            'Punjab General Supply'])
    supplier_names = {}
    for row in suppliers:
        old = row['name']
        if old in ('SYNTHETIC Noor Wholesale', 'SYNTHETIC Ravi Traders', 'SYNTHETIC Mehran Supply'):
            name = old[len('SYNTHETIC '):]
        elif old.startswith(('SYNTHETIC Verify Wholesale ', 'SYNTHETIC Cheaper ')):
            name = next(extra_suppliers)
        elif LABEL.search(old): raise ValueError('Unrecognized supplier label')
        else: name = old
        supplier_names[row['id']] = name
        replacements[old] = name
        values = dict(name=name, normalized_name=normalize(name))
        patch = {key: value for key, value in values.items() if row.get(key) != value}
        if patch: changes.append({'table': 'suppliers', 'id': row['id'], 'patch': patch})
    if len(set(map(normalize, supplier_names.values()))) != len(suppliers):
        raise ValueError('Supplier name collision')

    def display_fields(value):
        if isinstance(value, list): return [display_fields(item) for item in value]
        if not isinstance(value, dict): return value
        result = {}
        for key, item in value.items():
            if key in ('name', 'raw_product_name', 'supplier_name', 'product_name') and isinstance(item, str):
                item = replacements.get(item, item)
                if key == 'raw_product_name' and LABEL.search(item) and value.get('product_id') in product_names:
                    item = product_names[value['product_id']]
            elif key == 'normalized_supplier' and isinstance(item, str):
                item = normalize(replacements.get(value.get('supplier_name'), value.get('supplier_name') or item))
            elif key == 'message' and isinstance(item, str):
                item = _clean_message(item)
                for old, new in sorted(replacements.items(), key=lambda pair: -len(pair[0])):
                    item = item.replace(old, new)
            else: item = display_fields(item)
            result[key] = item
        return result

    for shop in data['shops']:
        if shop['name'] == 'My SmartShop' or LABEL.search(shop['name']):
            changes.append({'table': 'shops', 'id': shop['id'], 'patch': {'name': 'SmartShop General Store'}})
    for bill in data['bills']:
        values = {'supplier_name': supplier_names.get(bill.get('supplier_id'), replacements.get(bill.get('supplier_name'), bill.get('supplier_name')))}
        for field in ('document', 'confirmation_result'):
            if bill.get(field) is not None: values[field] = display_fields(bill[field])
        # Preserve invoice identity, hashes, amounts, dates, status and versions.
        patch = {key: value for key, value in values.items() if bill.get(key) != value}
        if patch: changes.append({'table': 'bills', 'id': bill['id'], 'patch': patch})
    for item in data['bill_items']:
        old = item.get('raw_product_name')
        name = replacements.get(old, old)
        if isinstance(name, str) and LABEL.search(name) and item.get('product_id') in product_names:
            name = product_names[item['product_id']]
        if name != old: changes.append({'table': 'bill_items', 'id': item['id'], 'patch': {'raw_product_name': name}})
    for flag in data['bill_flags']:
        values = display_fields({'message': flag['message'], 'details': flag.get('details')})
        patch = {key: value for key, value in values.items() if flag.get(key) != value}
        if patch: changes.append({'table': 'bill_flags', 'id': flag['id'], 'patch': patch})
    return changes


def verify_changes(before, after, changes):
    expected = {(change['table'], change['id']): change['patch'] for change in changes}
    for table in TABLES:
        old_rows = {row['id']: row for row in before[table]}
        new_rows = {row['id']: row for row in after[table]}
        if old_rows.keys() != new_rows.keys(): raise AssertionError('Record IDs changed in ' + table)
        for ident, row in old_rows.items():
            patch = expected.get((table, ident), {})
            if not set(patch) <= ALLOWED.get(table, set()): raise AssertionError('Unexpected field edit')
            anticipated = {**row, **patch}
            # Database-maintained metadata may advance during a name update.
            actual = dict(new_rows[ident])
            if patch and 'updated_at' in row: actual['updated_at'] = row['updated_at']
            if anticipated != actual: raise AssertionError('Non-presentation data changed in ' + table)


def apply_cleanup(client, user_id, shop_id, before=None, changes=None, progress=None):
    owner = client.table('shops').select('owner_id').eq('id', shop_id).single().execute().data
    if owner['owner_id'] != str(user_id): raise ValueError('Shop ownership mismatch')
    before = before or snapshot(client, shop_id)
    changes = plan_cleanup(before) if changes is None else changes
    # Raw item labels share a replacement across many bills. Update each group
    # together, scoped by shop, IDs and the original label; never resend amounts.
    groups = {}
    for change in changes:
        if change['table'] != 'bill_items': continue
        previous = next(row for row in before['bill_items'] if row['id'] == change['id'])
        key = (previous['raw_product_name'], change['patch']['raw_product_name'])
        groups.setdefault(key, []).append(change['id'])
    for (old_name, new_name), ids in groups.items():
        client.table('bill_items').update({'raw_product_name': new_name}).eq('shop_id', shop_id).in_('id', ids).eq('raw_product_name', old_name).execute()
    for index, change in enumerate(changes):
        table = change['table']; patch = change['patch']
        if table == 'bill_items': continue
        if not set(patch) <= ALLOWED[table]: raise ValueError('Unexpected field edit')
        previous = next(row for row in before[table] if row['id'] == change['id'])
        current = client.table(table).select('*').eq('id', change['id']).eq('id' if table == 'shops' else 'shop_id', shop_id).single().execute().data
        if all(current.get(key) == value for key, value in patch.items()): continue
        for key in patch:
            if current.get(key) != previous.get(key) and current.get(key) != patch[key]:
                raise ValueError('Concurrent presentation change; review before retrying')
        query = client.table(table).update(patch).eq('id', change['id']).eq('id' if table == 'shops' else 'shop_id', shop_id)
        if 'updated_at' in current: query = query.eq('updated_at', current['updated_at'])
        rows = query.execute().data
        if len(rows) != 1: raise ValueError('Concurrent edit prevented update')
        if progress and (index + 1) % 100 == 0: progress(index + 1, len(changes))
    after = snapshot(client, shop_id)
    verify_changes(before, after, changes)
    return {'changed_records': len(changes), 'changes_by_table': dict(Counter(c['table'] for c in changes)),
            'preserved_record_counts': {table: len(rows) for table, rows in after.items()},
            'financial_data_and_relationships_unchanged': True}


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--apply', action='store_true', help='Apply the reviewed presentation plan; default is read-only.')
    from app.config import ROOT, Settings
    parser.add_argument('--env-file', type=Path, default=ROOT / '.env')
    parser.add_argument('--account-file', type=Path, default=ROOT / '.local/demo_account.json')
    parser.add_argument('--isolation-account', type=Path, default=ROOT / '.local/isolation_account.json')
    args = parser.parse_args()
    from supabase import create_client, ClientOptions
    account = json.loads(args.account_file.read_text(encoding='utf-8'))
    if not account.get('is_demo'): raise ValueError('An explicitly designated demo shop is required')
    # Read the existing environment in place; never copy credentials to this checkout.
    cfg = Settings(_env_file=args.env_file)
    client = create_client(cfg.supabase_url, cfg.supabase_secret_key.get_secret_value(),
                           options=ClientOptions(auto_refresh_token=False, persist_session=False))
    local = ROOT / '.local'; local.mkdir(exist_ok=True)
    journal = local / 'presentation-cleanup.private.json'
    if journal.exists():
        state = json.loads(journal.read_text(encoding='utf-8'))
        if state['shop_id'] != account['shop_id']: raise ValueError('Journal belongs to another shop')
    else:
        before = snapshot(client, account['shop_id'])
        state = {'shop_id': account['shop_id'], 'before': before, 'changes': plan_cleanup(before)}
        isolation = json.loads(args.isolation_account.read_text(encoding='utf-8'))
        state['isolation_shop_id'] = isolation['shop_id']
        state['isolation_fingerprint'] = fingerprint(snapshot(client, isolation['shop_id']))
        state['credential_fingerprints'] = {str(p): hashlib.sha256(p.read_bytes()).hexdigest() for p in
                                            (args.account_file, args.isolation_account, args.env_file)}
        journal.write_text(json.dumps(state, ensure_ascii=False, indent=2), encoding='utf-8')
    print(json.dumps({'planned_records': len(state['changes']), 'by_table': dict(Counter(c['table'] for c in state['changes']))}), flush=True)
    if not args.apply: return
    result = apply_cleanup(client, account['user_id'], account['shop_id'], state['before'], state['changes'],
                           progress=lambda done, total: print(f'Updated {done}/{total} display records', flush=True))
    if fingerprint(snapshot(client, state['isolation_shop_id'])) != state['isolation_fingerprint']:
        raise AssertionError('Isolation shop data changed')
    for path, expected in state['credential_fingerprints'].items():
        if hashlib.sha256(Path(path).read_bytes()).hexdigest() != expected: raise AssertionError('Credentials changed')
    result.update(isolation_shop_unchanged=True, credentials_unchanged=True)
    state['result'] = result
    journal.write_text(json.dumps(state, ensure_ascii=False, indent=2), encoding='utf-8')
    print(json.dumps(result, indent=2), flush=True)


if __name__ == '__main__':
    try: main()
    except Exception as error:
        print(json.dumps({'ok': False, 'error_type': type(error).__name__, 'detail': str(error) if isinstance(error, (ValueError, AssertionError)) else 'Private snapshot retained; no credentials logged.'}))
        raise SystemExit(1)
