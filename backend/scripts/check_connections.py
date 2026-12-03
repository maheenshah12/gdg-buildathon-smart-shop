"""Bounded read-only probes; never prints exception messages, credentials or URLs."""
import argparse
import json
import sys
from pathlib import Path
sys.path.insert(0,str(Path(__file__).resolve().parents[1]))
import httpx
from google import genai
from google.genai import types
from app.config import settings

def main():
    parser=argparse.ArgumentParser()
    parser.add_argument('--generate',action='store_true',help='One tiny real inference using configured model.')
    args=parser.parse_args(); s=settings(); report={}
    with httpx.Client(timeout=15) as client:
        for name,path,key in [('supabase_auth','/auth/v1/settings',s.supabase_publishable_key),('supabase_rest','/rest/v1/',s.supabase_secret_key),('supabase_schema','/rest/v1/shops?select=id&limit=0',s.supabase_secret_key)]:
            try:
                r=client.get(s.supabase_url.rstrip('/')+path,headers={'apikey':key.get_secret_value()})
                report[name]={'http_status':r.status_code,'ok':r.is_success}
                if name=='supabase_rest' and r.is_success:
                    paths=r.json().get('paths',{})
                    report[name]['required_rpcs_visible']=all('/rpc/'+n in paths for n in ['ensure_shop','shop_execute'])
                if name=='supabase_schema' and not r.is_success: report[name]['schema_applied']=False
            except Exception as e: report[name]={'ok':False,'error_type':type(e).__name__}
    try:
        with genai.Client(api_key=s.gemini_api_key.get_secret_value(),http_options=types.HttpOptions(timeout=20000,retry_options=types.HttpRetryOptions(attempts=1))) as client:
            models=list(client.models.list(config={'page_size':100}))
            report['gemini_discovery']={'ok':True,'flash_models':[m.name for m in models if 'flash' in m.name.lower() and 'image' not in m.name.lower() and 'tts' not in m.name.lower()]}
            report['gemini_configured_model']=s.gemini_model or 'UNCONFIGURED'
            if args.generate:
                if not s.gemini_model: report['gemini_generation']={'ok':False,'reason':'Set GEMINI_MODEL explicitly in environment.'}
                else:
                    result=client.models.generate_content(model=s.gemini_model,contents='Reply with OK.',config={'max_output_tokens':64})
                    report['gemini_generation']={'ok':bool(result.text)}
    except Exception as e: report['gemini']={'ok':False,'error_type':type(e).__name__,'code':getattr(e,'code',None)}
    print(json.dumps(report,indent=2))

if __name__=='__main__': main()
