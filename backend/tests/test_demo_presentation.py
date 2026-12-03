"""Presentation changes must preserve ledger data and unambiguous matching."""
from copy import deepcopy
import pytest
from scripts.demo_presentation import TABLES, plan_cleanup, verify_changes, LABEL
from app.services.inventory import match_product
from app.utils.core import normalize


def shop_data():
    data = {table: [] for table in TABLES}
    data['shops'] = [{'id': 'shop', 'name': 'My SmartShop', 'owner_id': 'owner'}]
    data['products'] = [
        {'id': 'sugar', 'name': 'SYNTHETIC DEMO Sugar', 'normalized_name': 'synthetic demo sugar',
         'aliases': ['Demo Cheeni', 'ڈیمو چینی'], 'category': 'SYNTHETIC_DEMO', 'base_unit': 'kg', 'selling_price': '180.0000'},
        {'id': 'rice', 'name': 'SYNTHETIC DEMO Rice', 'normalized_name': 'synthetic demo rice',
         'aliases': ['Demo Chawal'], 'category': 'SYNTHETIC_DEMO', 'base_unit': 'kg', 'selling_price': '200.0000'},
    ]
    data['suppliers'] = [{'id': 'supplier', 'name': 'SYNTHETIC Noor Wholesale', 'normalized_name': 'synthetic noor wholesale'}]
    data['bills'] = [{'id': 'bill', 'supplier_id': 'supplier', 'supplier_name': 'SYNTHETIC Noor Wholesale',
                     'invoice_number': 'SYNTHETIC-DEMO-1', 'status': 'confirmed', 'version': 3,
                     'document': {'supplier_name': 'SYNTHETIC Noor Wholesale', 'normalized_supplier': 'synthetic noor wholesale',
                                  'items': [{'product_id': 'sugar', 'raw_product_name': 'SYNTHETIC DEMO Sugar',
                                             'quantity': '10', 'received_quantity': '8', 'unit_rate': '125.0000'}],
                                  'flags': [{'message': 'SYNTHETIC: Counted 8 of 10 units.', 'details': {'missing_quantity': '2'}}]},
                     'confirmation_result': {'items': [{'name': 'SYNTHETIC DEMO Sugar', 'quantity': '8'}]}}]
    data['bill_items'] = [{'id': 'item', 'bill_id': 'bill', 'product_id': 'sugar', 'raw_product_name': 'SYNTHETIC DEMO Sugar', 'received_quantity': '8'}]
    data['stock'] = [{'id': 'stock', 'product_id': 'sugar', 'quantity': '12.2500'}]
    data['sales'] = [{'id': 'sale', 'product_id': 'sugar', 'quantity': '2', 'total_amount': '360.00'}]
    data['idempotency_keys'] = [{'id': 'retry', 'request_hash': 'unchanged', 'response_data': {'name': 'SYNTHETIC DEMO Sugar'}}]
    return data


def projected(data, changes):
    result = deepcopy(data)
    for change in changes:
        row = next(row for row in result[change['table']] if row['id'] == change['id'])
        row.update(change['patch'])
    return result


def test_natural_names_preserve_urdu_and_roman_urdu_matching():
    data = shop_data(); result = projected(data, plan_cleanup(data))
    for name in ['Sugar', 'Cheeni', 'Chini', 'چینی']:
        assert match_product(result['products'], name=name)['id'] == 'sugar'
    for name in ['Rice', 'Chawal', 'چاول']:
        assert match_product(result['products'], name=name)['id'] == 'rice'
    assert not any(LABEL.search(alias) for row in result['products'] for alias in [row['name'], *row['aliases']])
    assert all(row['normalized_name'] == normalize(row['name']) for row in result['products'])
    assert all(row['category'] == 'Staples' for row in result['products'])


def test_cleanup_preserves_bills_numbers_quantities_and_retry_receipts():
    data = shop_data(); changes = plan_cleanup(data); result = projected(data, changes)
    verify_changes(data, result, changes)
    assert result['bills'][0]['document']['items'][0]['received_quantity'] == '8'
    assert result['bills'][0]['invoice_number'] == 'SYNTHETIC-DEMO-1'
    assert result['bills'][0]['document']['normalized_supplier'] == 'noor wholesale'
    assert result['idempotency_keys'] == data['idempotency_keys']
    assert result['sales'] == data['sales'] and result['stock'] == data['stock']


def test_cleanup_is_repeatable_without_more_changes():
    data = shop_data(); result = projected(data, plan_cleanup(data))
    assert plan_cleanup(result) == []


def test_financial_change_is_rejected():
    data = shop_data(); changes = plan_cleanup(data); result = projected(data, changes)
    result['stock'][0]['quantity'] = '0'
    with pytest.raises(AssertionError, match='Non-presentation'):
        verify_changes(data, result, changes)


def test_duplicate_natural_name_is_rejected_before_writing():
    data = shop_data(); data['products'].append({**data['products'][0], 'id': 'another', 'name': 'Sugar'})
    with pytest.raises(ValueError, match='collision'): plan_cleanup(data)


def test_duplicate_alias_is_rejected_before_writing():
    data = shop_data(); data['products'][1]['aliases'].append('Cheeni')
    with pytest.raises(ValueError, match='alias collision'): plan_cleanup(data)


def test_unknown_test_record_requires_a_reviewed_name():
    data = shop_data(); data['products'][0]['name'] = 'SYNTHETIC UNKNOWN ITEM'
    with pytest.raises(ValueError, match='Unrecognized product'): plan_cleanup(data)
