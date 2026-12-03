"""Opt-in real Cloud Run checks with the existing demo identity; no stock writes.

Bill extraction deliberately saves one labeled pending-review draft. Reusing the
same run ID and generated image reuses that draft; it never confirms a purchase.
Private response evidence stays in .local. Public evidence contains no tokens.
"""
import argparse
from datetime import datetime, timezone
from decimal import Decimal
import io
import json
from pathlib import Path
from time import perf_counter
from urllib.parse import urlsplit
import httpx
from PIL import Image, ImageDraw, ImageFont
from app.config import ROOT, settings


def main():
    parser=argparse.ArgumentParser()
    parser.add_argument('--base-url',required=True)
    parser.add_argument('--run-id',default='cloud-production-v1')
    parser.add_argument('--bill-extraction',action='store_true',help='Save one synthetic review draft, never confirm stock.')
    args=parser.parse_args()
    base=args.base_url.rstrip('/')
    parsed=urlsplit(base)
    if parsed.scheme!='https' or not parsed.hostname or not parsed.hostname.endswith('.run.app') or parsed.path:
        raise SystemExit('Use the actual HTTPS Cloud Run service origin.')
    cfg=settings()
    account=json.loads((ROOT/'.local/demo_account.json').read_text())
    auth=httpx.post(cfg.supabase_url+'/auth/v1/token?grant_type=password',
                    headers={'apikey':cfg.supabase_publishable_key.get_secret_value()},
                    json={k:account[k] for k in ('email','password')},timeout=30)
    if auth.status_code!=200:
        raise SystemExit('Existing demo sign-in failed: HTTP '+str(auth.status_code))
    token=auth.json()['access_token']
    private={}; checks=[]
    def check(name,response,elapsed,expected=200,action=None):
        if response.status_code!=expected:
            (ROOT/'.local/production-smoke-failure.json').write_text(json.dumps({
                'check':name,'status':response.status_code,'body':response.text,
                'server':response.headers.get('server'),'seconds':elapsed},indent=2),encoding='utf-8')
            print('Failed response saved privately for diagnosis:',name,response.status_code,flush=True)
        assert response.status_code==expected,(name,response.status_code)
        value=response.json() if 'application/json' in response.headers.get('content-type','') else None
        private[name]=value
        (ROOT/'.local/production-smoke-private.json').write_text(json.dumps(private,indent=2,ensure_ascii=False),encoding='utf-8')
        if expected==200 and value is not None:
            assert value.get('success') is True,name
            if action: assert value.get('action')==action,(name,value.get('action'))
        private[name]=value
        checks.append({'check':name,'http_status':response.status_code,
                       'seconds':round(elapsed,3),'action':value.get('action') if isinstance(value,dict) else None})
        print(name,response.status_code,f'{elapsed:.3f}s',flush=True)
        return value
    def request(client,method,path,**kwargs):
        began=perf_counter(); r=client.request(method,path,**kwargs)
        return r,perf_counter()-began

    with httpx.Client(base_url=base,timeout=125) as public, httpx.Client(base_url=base,timeout=125,
            headers={'Authorization':'Bearer '+token}) as client:
        # First probe may include a cold start; do not claim exact cold-start attribution.
        check('health_first_probe',*request(public,'GET','/health'))
        check('health_warm_probe',*request(public,'GET','/health'))
        for path in ('/docs','/openapi.json'):
            r,elapsed=request(public,'GET',path)
            assert r.status_code==200,path
            checks.append({'check':path,'http_status':r.status_code,'seconds':round(elapsed,3)})
            if path=='/openapi.json':
                assert r.json()==json.loads((ROOT/'openapi.json').read_text()),'Deployed OpenAPI differs'
        check('missing_auth',*request(public,'GET','/stock'),expected=401)
        check('invalid_auth',*request(public,'GET','/stock',headers={'Authorization':'Bearer invalid'}),expected=401)
        for origin,allowed in [('https://smartshop-livid.vercel.app',True),('https://untrusted.example',False)]:
            r,elapsed=request(public,'OPTIONS','/voice',headers={'Origin':origin,
                'Access-Control-Request-Method':'POST','Access-Control-Request-Headers':'authorization,content-type'})
            assert (r.headers.get('access-control-allow-origin')==origin)==allowed
            assert r.status_code==(200 if allowed else 400)
            checks.append({'check':'cors_allowed' if allowed else 'cors_forbidden',
                           'http_status':r.status_code,'seconds':round(elapsed,3)})
        before={}
        for path in ('/me','/stock','/sales','/suppliers/compare','/reorder','/actions/recent','/products','/bills'):
            before[path]=check('read'+path,*request(client,'GET',path))['data']
        stock={p['id']:Decimal(p['quantity']) for p in before['/stock']}
        sales_count=before['/sales']['total_records']
        commands=[('en','Show the current inventory. Do not change any stock.'),
                  ('roman_ur','Mujhe maujooda inventory dikhao. Koi stock tabdeel na karo.'),
                  ('ur','موجودہ اسٹاک دکھائیں، کوئی تبدیلی نہ کریں۔')]
        for lang,message in commands:
            check('gemini_text_'+lang,*request(client,'POST','/chat',json={'message':message,
                'language':lang,'idempotency_key':args.run_id+'-text-'+lang}),action='get_stock')
        for number,action in [(3,'get_stock'),(4,'get_sales'),(5,'compare_suppliers')]:
            path=ROOT/f'.local/audio-tests/rec_{number}.ogg'
            check('genuine_urdu_audio_'+str(number),*request(client,'POST','/voice',
                files={'audio':(path.name,path.read_bytes(),'audio/ogg')},
                data={'language':'ur','idempotency_key':args.run_id+'-audio-'+str(number)}),action=action)
        if args.bill_extraction:
            image=Image.new('RGB',(1300,900),'white'); draw=ImageDraw.Draw(image)
            font=ImageFont.truetype('C:/Windows/Fonts/arial.ttf',32)
            rows=['SYNTHETIC CLOUD RUN VERIFICATION - NOT A REAL INVOICE',
                  'Supplier: Synthetic Cloud Smoke Wholesaler','Invoice: '+args.run_id,
                  'Date: 2026-12-03','Item: Demo Cheeni Sugar | Quantity: 2 kg | Unit rate: PKR 125',
                  'Line total: PKR 250','Subtotal: PKR 250','Discount: PKR 0',
                  'Tax: PKR 0','Other charges: PKR 0','Final total: PKR 250']
            for i,row in enumerate(rows): draw.text((35,35+65*i),row,fill='black',font=font)
            stream=io.BytesIO(); image.save(stream,format='PNG'); raw=stream.getvalue()
            (ROOT/'.local/production-bill.synthetic.png').write_bytes(raw)
            result=check('gemini_bill_image',*request(client,'POST','/bill',
                files={'image':('production-bill.synthetic.png',raw,'image/png')},
                data={'idempotency_key':args.run_id+'-bill'}))
            assert result['status']=='pending_review' and result['data']['status']=='pending_review'
            document=result['data']['document']
            assert Decimal(document['declared_total'])==250 and len(document['items'])==1
            item=document['items'][0]
            assert Decimal(item['quantity'])==2 and Decimal(item['unit_rate'])==125
            assert item['received_quantity'] is None
        after_stock=check('stock_after_ai',*request(client,'GET','/stock'))['data']
        after_sales=check('sales_after_ai',*request(client,'GET','/sales'))['data']
        assert stock=={p['id']:Decimal(p['quantity']) for p in after_stock},'Unexpected inventory mutation'
        assert sales_count==after_sales['total_records'],'Unexpected sale mutation'

    report={'verified_at_utc':datetime.now(timezone.utc).isoformat(),'base_url':base,
            'real_cloud_run':True,'real_gemini':True,'real_hosted_supabase':True,'mocked':False,
            'checks':checks,'passed':len(checks),'stock_unchanged':True,'sales_unchanged':True,
            'intentional_changes':'One synthetic pending-review bill draft; no confirmation or stock changes.' if args.bill_extraction else 'None.',
            'latency_scope':'First versus immediate warm health probes; cold start not independently attributed.',
            'model':cfg.gemini_model}
    (ROOT/'.local/production-smoke-private.json').write_text(json.dumps(private,indent=2,ensure_ascii=False),encoding='utf-8')
    (ROOT/'PRODUCTION_VERIFICATION.json').write_text(json.dumps(report,indent=2),encoding='utf-8')
    print('All deployed checks passed:',len(checks),flush=True)


if __name__=='__main__': main()
