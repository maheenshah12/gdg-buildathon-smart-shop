import hashlib
from datetime import date
from typing import Annotated, Literal
from uuid import UUID
from fastapi import APIRouter, Depends, File, Form, Header, Query, UploadFile
from app.dependencies import context, Context
from app.schemas.models import Chat, Product, ProductEdit, BillReview, Confirm, Key
from app.services import inventory, reports, bills
from app.agents import orchestrator
from app.agents.gemini import Gemini
from app.utils.core import envelope, DomainError, Clarification, digest
from app.utils.media import image_bytes, audio_bytes
from app.config import settings
from app.schemas.responses import Envelope,ProductRecord,StockRecord,SalesReport,ComparisonReport,ReorderReport,BillRecord,AgentResponse
from app.schemas.responses import MeRecord,ActionRecord,BillPage,BillConfirmation
from typing import Any

router=APIRouter()
Ctx=Annotated[Context,Depends(context)]
RetryKey=Annotated[Key,Header(alias='Idempotency-Key')]

def upload(file,limit):
    try:
        data=file.file.read(limit+1)
        if len(data)>limit: raise DomainError('Upload exceeds size limit.',413)
        if not data: raise DomainError('Empty upload.',422)
        return data
    finally: file.file.close()

@router.get('/me',response_model=Envelope[MeRecord])
def me(ctx:Ctx): return envelope({'user_id':ctx.user_id,'shop':ctx.shop})

@router.get('/products',response_model=Envelope[list[StockRecord]])
def get_products(ctx:Ctx,search:str|None=Query(None,max_length=160)):
    return envelope(inventory.stock(ctx.repo,search=search))

@router.post('/products',status_code=201,response_model=Envelope[ProductRecord])
def create_product(body:Product,ctx:Ctx,idempotency_key:RetryKey):
    return envelope(ctx.repo.mutate('create_product',idempotency_key,inventory.product_payload(body)),'create_product')

@router.patch('/products/{product_id}',response_model=Envelope[ProductRecord])
def edit_product(product_id:UUID,body:ProductEdit,ctx:Ctx,idempotency_key:RetryKey):
    if any(k in body.model_fields_set and getattr(body,k) is None for k in ['name','aliases','low_stock_threshold']): raise DomainError('Name, aliases and threshold cannot be null.')
    return envelope(ctx.repo.mutate('edit_product',idempotency_key,{'product_id':str(product_id),**inventory.product_payload(body)}),'edit_product')

@router.get('/stock',response_model=Envelope[list[StockRecord]])
def get_stock(ctx:Ctx,search:str|None=Query(None,max_length=160),category:str|None=Query(None,max_length=80),low_stock:bool=False):
    return envelope(inventory.stock(ctx.repo,search,category,low_stock),'get_stock')

@router.get('/sales',response_model=Envelope[SalesReport])
def get_sales(ctx:Ctx,start:date|None=None,end:date|None=None,product_id:UUID|None=None,page:int=Query(1,ge=1),page_size:int=Query(50,ge=1,le=200)):
    return envelope(reports.sales(ctx.repo,start,end,product_id,page,page_size),'get_sales')

@router.get('/suppliers/compare',response_model=Envelope[ComparisonReport])
def compare(ctx:Ctx,start:date|None=None,end:date|None=None,month:str|None=Query(None,pattern=r'^\d{4}-\d{2}$')):
    return envelope(reports.compare(ctx.repo,start,end,month),'compare_suppliers')

@router.get('/reorder',response_model=Envelope[ReorderReport])
def reorder(ctx:Ctx): return envelope(reports.reorder(ctx.repo),'get_reorder_advice')

@router.get('/actions/recent',response_model=Envelope[list[ActionRecord]])
def actions(ctx:Ctx,limit:int=Query(20,ge=1,le=100)):
    return envelope(orchestrator.recent(ctx.repo,'agent_actions',limit))

@router.post('/chat',response_model=AgentResponse,response_model_exclude_unset=True)
def chat(body:Chat,ctx:Ctx): return orchestrator.run(ctx.repo,body)

@router.post('/voice',response_model=AgentResponse,response_model_exclude_unset=True)
def voice(ctx:Ctx,audio:UploadFile=File(...),language:Literal['auto','en','ur','roman_ur']=Form('auto'),idempotency_key:Key=Form(...)):
    raw=upload(audio,settings().max_audio_size_mb*1024*1024)
    request_hash=digest({'audio_hash':hashlib.sha256(raw).hexdigest(),'language':language,'source':'voice'})
    replay=ctx.repo.agent_replay(idempotency_key,request_hash)
    if replay is not None:
        return {**envelope(replay,'replayed',orchestrator.committed_message(language)),'transcript':None,'language':language,'replayed':True}
    raw,mime=audio_bytes(raw,audio.content_type or '')
    transcript=Gemini().transcribe(raw,mime,language=language)
    if not transcript.transcript.strip(): raise DomainError('No intelligible speech detected. No records changed.',422)
    try:
        result=orchestrator.run(ctx.repo,Chat(message=transcript.transcript,language=language,idempotency_key=idempotency_key),'voice',request_hash=request_hash)
    except Clarification as exc:
        result=envelope(exc.data,None,exc.message,'clarification_required')
    return {**result,'transcript':transcript.transcript,'language':transcript.language}

@router.post('/bill',response_model=Envelope[BillRecord])
def bill(ctx:Ctx,image:UploadFile=File(...),idempotency_key:Key|None=Form(None)):
    raw=upload(image,settings().max_image_size_mb*1024*1024); image_hash=hashlib.sha256(raw).hexdigest()
    key=idempotency_key or 'image:'+image_hash
    receipts=ctx.repo.rows('idempotency_keys',operation='create_bill',idempotency_key=key)
    if receipts and receipts[0]['response_data']['image_hash']!=image_hash: raise DomainError('Idempotency key reused for another image.',409)
    existing=ctx.repo.rows('bills',image_hash=image_hash)
    if existing:
        result=ctx.repo.mutate('create_bill',key,{'image_hash':image_hash,'document':existing[0]['document']})
        return envelope(result,'read_bill','Existing bill returned.',result['status'])
    raw,mime=image_bytes(raw,image.content_type or '')
    draft=Gemini().read_bill(raw,mime); document=bills.evaluate(ctx.repo,draft)
    result=ctx.repo.mutate('create_bill',key,{'image_hash':image_hash,'document':document})
    return envelope(result,'read_bill','Review extraction and verify received quantities before confirmation.','pending_review')

@router.get('/bills',response_model=Envelope[BillPage])
def list_bills(ctx:Ctx,page:int=Query(1,ge=1),page_size:int=Query(20,ge=1,le=100)):
    rows=sorted(ctx.repo.rows('bills'),key=lambda b:(b['created_at'],b['id']),reverse=True)
    return envelope({'records':rows[(page-1)*page_size:page*page_size],'total_records':len(rows),'page':page,'page_size':page_size})

@router.get('/bills/{bill_id}',response_model=Envelope[BillRecord])
def get_bill(bill_id:UUID,ctx:Ctx): return envelope(ctx.repo.one('bills',bill_id))

@router.patch('/bills/{bill_id}',response_model=Envelope[BillRecord])
def review_bill(bill_id:UUID,body:BillReview,ctx:Ctx,idempotency_key:RetryKey):
    ctx.repo.one('bills',bill_id)
    draft=bills.draft_from_document(body.model_dump(mode='json'))
    document=bills.evaluate(ctx.repo,draft,bill_id)
    result=ctx.repo.mutate('review_bill',idempotency_key,{'bill_id':str(bill_id),'version':body.version,'document':document})
    return envelope(result,'check_bill','Review saved.','pending_review')

@router.post('/bills/{bill_id}/confirm',response_model=Envelope[BillConfirmation])
def confirm_bill(bill_id:UUID,body:Confirm,ctx:Ctx):
    b=ctx.repo.one('bills',bill_id)
    if b['status']=='confirmed':
        result=ctx.repo.mutate('confirm_bill',body.idempotency_key,{'bill_id':str(bill_id),**body.model_dump(exclude={'idempotency_key'}),'document':b['document']})
        return envelope(result,'confirm_bill','Bill was already confirmed.')
    document=bills.evaluate(ctx.repo,bills.draft_from_document(b['document']),bill_id,body.all_items_received)
    missing=[k for k in ['supplier_name','invoice_date','declared_total','discount','tax','other_charges'] if document.get(k) is None or document.get(k)=='']
    for i,it in enumerate(document['items']):
        missing.extend(f'items[{i}].{k}' for k in ['raw_product_name','quantity','received_quantity','unit','unit_rate','line_total','normalized_quantity','normalized_received','normalized_rate'] if it.get(k) is None)
        if not it['product_id'] and not it['new_product']: missing.append(f'items[{i}].product_id or new_product')
    if not document['items']: missing.append('items')
    if missing: raise DomainError('Correct required fields and verify receipts before confirmation.',422,{'missing_fields':missing})
    result=ctx.repo.mutate('confirm_bill',body.idempotency_key,{'bill_id':str(bill_id),**body.model_dump(exclude={'idempotency_key'}),'document':document})
    return envelope(result,'confirm_bill','Bill confirmed; actual received quantities added to inventory.')
