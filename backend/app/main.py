from contextlib import asynccontextmanager
from decimal import Decimal
from fastapi import FastAPI, Request
from fastapi.exceptions import RequestValidationError
from fastapi.responses import JSONResponse
from fastapi.middleware.cors import CORSMiddleware
from starlette.exceptions import HTTPException
from app.config import settings
from app.routes.api import router
from app.utils.core import DomainError, Clarification, envelope, json_safe
from app.schemas.responses import ErrorEnvelope, Envelope, HealthRecord

def error_body(message,data=None):
    return {'success':False,'status':'error','action':None,'message':message,'data':data or {}}

class BodyLimit:
    def __init__(self,app,limit=22*1024*1024): self.app,self.limit=app,limit
    async def __call__(self,scope,receive,send):
        if scope['type']!='http': return await self.app(scope,receive,send)
        length=dict(scope.get('headers',[])).get(b'content-length')
        if length and (not length.isdigit() or int(length)>self.limit):
            return await JSONResponse(error_body('Request body exceeds limit.'),status_code=413)(scope,receive,send)
        size=0
        async def bounded_receive():
            nonlocal size
            event=await receive(); size+=len(event.get('body',b''))
            if size>self.limit: raise DomainError('Request body exceeds limit.',413)
            return event
        await self.app(scope,bounded_receive,send)

@asynccontextmanager
async def lifespan(app):
    settings().validate_production()
    yield

app=FastAPI(title=settings().app_name,version='1.0.0',lifespan=lifespan,description='Authenticated SmartShop backend. Decimal business values are JSON strings. All mutation retries require the same client key.',responses={code:{'model':ErrorEnvelope} for code in (401,403,404,409,413,415,422,429,503)})
app.add_middleware(BodyLimit)
origins=[o.strip() for o in settings().frontend_origins.split(',') if o.strip() and o.strip()!='*']
app.add_middleware(CORSMiddleware,allow_origins=origins,allow_credentials=True,allow_methods=['GET','POST','PATCH','OPTIONS'],allow_headers=['Authorization','Content-Type','Idempotency-Key'])

@app.exception_handler(DomainError)
async def domain_handler(request:Request,exc:DomainError):
    if isinstance(exc,Clarification): return JSONResponse(envelope(exc.data,None,exc.message,'clarification_required'))
    return JSONResponse(json_safe(error_body(exc.message,exc.data)),status_code=exc.code)

@app.exception_handler(RequestValidationError)
async def validation_handler(request:Request,exc:RequestValidationError):
    return JSONResponse(error_body('Invalid request.',{'errors':[{'location':list(e['loc']),'type':e['type']} for e in exc.errors()]}),status_code=422)

@app.exception_handler(HTTPException)
async def http_handler(request:Request,exc:HTTPException):
    return JSONResponse(error_body('Request rejected.'),status_code=exc.status_code)

@app.exception_handler(Exception)
async def unexpected_handler(request:Request,exc:Exception):
    return JSONResponse(error_body('Internal service error. Retry mutations only with the original idempotency key.'),status_code=500)

@app.get('/health',response_model=Envelope[HealthRecord])
def health(): return envelope({'service':'SmartShop','alive':True},message='Service running. Connectivity is checked separately.')

app.include_router(router)
