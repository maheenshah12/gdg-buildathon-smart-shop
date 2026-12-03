from decimal import Decimal
import pytest
from app.services.inventory import match_product,quantity_in_base,prepare_sale,prepare_adjustment,stock
from app.schemas.models import Sale,Adjustment
from app.utils.core import Clarification,DomainError,normalize

@pytest.mark.parametrize('name',['Sugar','cheeni','CHINI','چینی','  Sugar  '])
def test_alias(catalog,name): assert match_product(catalog,name=name)['id']==catalog[0]['id']

def test_variants_not_silent(catalog):
    with pytest.raises(Clarification): match_product(catalog,name='Pepsi 1.5 L')
    catalog.append({**catalog[1],'id':'another','name':'Pepsi 1.5 L'})
    with pytest.raises(Clarification) as e: match_product(catalog,name='Pepsi')
    assert len(e.value.data['options'])==2

@pytest.mark.parametrize('q,unit,index,expected',[(500,'g',0,'.5'),(2,'kilo',0,'2'),(2,'carton',1,'48'),(2,'dozen',1,'24'),(1,'bottles',1,'1')])
def test_units(catalog,q,unit,index,expected): assert quantity_in_base(q,unit,catalog[index])[0]==Decimal(expected)

@pytest.mark.parametrize('q,unit,index',[('.5','piece',1),(2,'ml',0),(-1,'kg',0)])
def test_invalid_units(catalog,q,unit,index):
    with pytest.raises(DomainError): quantity_in_base(q,unit,catalog[index])

def test_multiline_sale_conversion(repo):
    args=Sale(items=[{'name':'Cheeni','quantity':'500','unit':'g','unit_price':'.2'},{'name':'Pepsi','quantity':'2','unit':'bottle'}])
    result=prepare_sale(repo,args)
    assert result['items'][0]['quantity']==Decimal('.5')
    assert result['items'][0]['unit_price']==Decimal(200)
    assert len(result['items'])==2

def test_missing_price(repo):
    repo.data['products'][0]['selling_price']=None
    with pytest.raises(Clarification): prepare_sale(repo,Sale(items=[{'name':'Sugar','quantity':1,'unit':'kg'}]))

@pytest.mark.parametrize('mode',['add','remove','set'])
def test_adjustment_modes(repo,mode):
    a=prepare_adjustment(repo,Adjustment(name='Cheeni',mode=mode,quantity=10,unit='kg',reason='Counted stock'))
    assert a['mode']==mode and a['quantity']==10

def test_stock_precedence(repo):
    repo.data['stock'][0]['quantity']='0'
    assert stock(repo,search='Cheeni')[0]['status']=='out_of_stock'
    assert len(stock(repo,low_stock=True))==1

def test_number_normalization(): assert normalize('Pepsi ۲۵۰ ml')=='pepsi 250 ml'
