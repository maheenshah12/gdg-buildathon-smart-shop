"""Opt-in actual /voice tests for the five user-supplied Urdu recordings.

Uses only the saved demo account. Saves transcripts/results under ignored .local.
Fixed file-hash keys prevent duplicate sales when a run is resumed.
"""
import argparse
import hashlib
import json
import subprocess
from decimal import Decimal
from pathlib import Path
import httpx
from app.config import ROOT,settings
from app.services.inventory import match_product
from app.database import Repository

CASES=[
    ('rec_1.ogg','Do kilo cheeni bechi hai','record_sale'),
    ('rec_2.ogg','Paanch kilo chawal stock mein add karo','update_stock'),
    ('rec_3.ogg','Cheeni ka kitna stock baqi hai?','get_stock'),
    ('rec_4.ogg','Aaj kitne ki sale hui hai?','get_sales'),
    ('rec_5.ogg','Sabse sasta wholesaler konsa hai?','compare_suppliers'),
]

def main():
    parser=argparse.ArgumentParser()
    parser.add_argument('--execute-demo-commands',action='store_true',required=True)
    parser.add_argument('--run-id',default='v1',help='Reuse this ID for retries; a new ID intentionally executes a new test.')
    parser.add_argument('--only',choices=[c[0] for c in CASES],action='append')
    args=parser.parse_args()
    if not args.run_id.isalnum(): parser.error('run-id must contain letters/digits only.')
    folder=ROOT/'.local/audio-tests'
    output=folder/f'voice_results_{args.run_id}.json'
    account=json.loads((ROOT/'.local/demo_account.json').read_text())
    assert account['is_demo'], 'A designated demo account is required.'
    token=(ROOT/'.local/demo_access_token.txt').read_text().strip()
    repo=Repository(account['user_id'],account['shop_id'])
    catalog=repo.rows('products')
    sugar=match_product(catalog,name='Cheeni')
    rice=match_product(catalog,name='Chawal')
    def stocks(): return {s['product_id']:s['quantity'] for s in repo.rows('stock')}
    report=json.loads(output.read_text(encoding='utf-8')) if output.exists() else {
        'model':settings().gemini_model,'input_provenance':'Five genuine user-supplied Urdu recordings; expected commands supplied by user in file order.',
        'sugar_product_id':sugar['id'],'rice_product_id':rice['id'],'cases':{}}
    if not report.get('setup_complete') and (not args.only or 'rec_1.ogg' in args.only):
        quantity=Decimal(stocks()[sugar['id']])
        if quantity<2:
            added=str(Decimal(2)-quantity)
            repo.mutate('update_stock','urdu-audio-fixture-stock-'+args.run_id,{
                'product_id':sugar['id'],'mode':'add','quantity':added,
                'reason':'SYNTHETIC genuine Urdu audio sale test precondition; no reseed or reset'})
            report['setup']={'sugar_before':str(quantity),'sugar_added':added,'reason':'Ensure the requested 2 kg test sale has stock.'}
        report['setup_complete']=True
        output.write_text(json.dumps(report,ensure_ascii=False,indent=2),encoding='utf-8')
    with httpx.Client(base_url='http://127.0.0.1:8000',headers={'Authorization':'Bearer '+token},timeout=400) as api:
        assert api.get('/me').json()['data']['user_id']==account['user_id']
        for filename,expected,action in CASES:
            if args.only and filename not in args.only: continue
            path=folder/filename; raw=path.read_bytes(); sha=hashlib.sha256(raw).hexdigest()
            previous=report['cases'].get(filename)
            if previous and previous.get('passed') and previous['sha256']==sha:
                print(json.dumps({'file':filename,'already_verified':True}),flush=True); continue
            before=stocks(); sales_before={s['id'] for s in repo.rows('sales')}
            key='genuine-urdu-'+args.run_id+'-'+sha
            response=api.post('/voice',files={'audio':(filename,raw,'audio/ogg')},data={'language':'ur','idempotency_key':key})
            body=response.json(); after=stocks()
            new_sales=[s for s in repo.rows('sales') if s['id'] not in sales_before]
            delta={pid:str(Decimal(after[pid])-Decimal(q)) for pid,q in before.items() if Decimal(q)!=Decimal(after[pid])}
            probe=json.loads(subprocess.check_output(['ffprobe','-v','error','-show_streams','-show_format','-of','json',str(path)]))
            row={'sha256':sha,'expected_command':expected,'expected_action':action,'http_status':response.status_code,
                 'codec':probe['streams'][0]['codec_name'],'seconds':probe['format']['duration'],
                 'response':body,'stock_before':{sugar['id']:before[sugar['id']],rice['id']:before[rice['id']]},
                 'stock_after':{sugar['id']:after[sugar['id']],rice['id']:after[rice['id']]},'stock_delta':delta,'new_sales':new_sales}
            passed=response.status_code==200 and body.get('action')==action and bool(body.get('transcript'))
            if action=='record_sale':
                passed=passed and delta=={sugar['id']:'-2.0000'} and len(new_sales)==1
                passed=passed and new_sales[0]['product_id']==sugar['id'] and Decimal(new_sales[0]['quantity'])==2
            elif action=='update_stock': passed=passed and delta=={rice['id']:'5.0000'} and not new_sales
            else:
                passed=passed and not delta and not new_sales
                results=body.get('data',{}).get('results',[])
                result=next((r['data'] for r in results if r['tool']==action),None)
                if action=='get_stock':
                    passed=passed and result is not None and any(p['id']==sugar['id'] and Decimal(p['quantity'])==Decimal(after[sugar['id']]) for p in result)
                elif action=='get_sales': passed=passed and result==api.get('/sales').json()['data']
                elif action=='compare_suppliers': passed=passed and result==api.get('/suppliers/compare').json()['data']
            if passed and action in ('record_sale','update_stock'):
                replay=api.post('/voice',files={'audio':(filename,raw,'audio/ogg')},data={'language':'ur','idempotency_key':key})
                row['retry_verified']=replay.status_code==200 and replay.json().get('replayed') is True and replay.json()['data']==body['data'] and stocks()==after
                passed=passed and row['retry_verified']
            row['passed']=bool(passed); report['cases'][filename]=row
            output.write_text(json.dumps(report,ensure_ascii=False,indent=2),encoding='utf-8')
            print(json.dumps({'file':filename,'passed':row['passed'],'http_status':response.status_code,'action':body.get('action'),'status':body.get('status'),'transcript':body.get('transcript'),'stock_delta':delta},ensure_ascii=True),flush=True)
    if not all(r['passed'] for r in report['cases'].values()): raise SystemExit(1)

if __name__=='__main__': main()
