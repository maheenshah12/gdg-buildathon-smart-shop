"""Read-only local API, authentication and documented route smoke checks."""
import json
import os
from datetime import datetime,timezone
import httpx
from app.config import ROOT


def main():
    base=os.environ.get('SMARTSHOP_API_BASE','http://127.0.0.1:8000')
    if not base.startswith(('http://127.0.0.1:','http://localhost:')):
        raise SystemExit('This smoke checker requires a local API.')
    token=(ROOT/'.local/demo_access_token.txt').read_text().strip()
    contract=(ROOT/'API_CONTRACT.md').read_text(encoding='utf-8')
    results={}
    with httpx.Client(base_url=base,timeout=60) as client:
        spec=client.get('/openapi.json').raise_for_status().json()
        checked_in=json.loads((ROOT/'openapi.json').read_text(encoding='utf-8'))
        assert spec==checked_in,'Restart the server or regenerate openapi.json.'
        assert client.get('/docs').status_code==200
        for path,operations in spec['paths'].items():
            for method,operation in operations.items():
                assert f'{method.upper()} {path}' in contract,(method,path,'missing contract route')
                success=operation['responses'].get('200') or operation['responses'].get('201')
                assert success['content']['application/json']['schema'],(method,path,'missing response schema')
                if path!='/health': assert operation.get('security'),(method,path,'missing authentication schema')
            if 'get' not in operations or '{' in path: continue
            public=client.get(path)
            assert public.status_code==(200 if path=='/health' else 401),(path,public.status_code)
            result=client.get(path,headers={'Authorization':'Bearer '+token})
            assert result.status_code==200 and result.json()['success'],(path,result.status_code)
            results[path]={'without_token':public.status_code,'with_valid_token':result.status_code}
    report={'verified_at_utc':datetime.now(timezone.utc).isoformat(),'routes':results,
            'documented_operations':sum(len(v) for v in spec['paths'].values()),
            'openapi_matches_running_server':True,'all_success_schemas_present':True}
    (ROOT/'LOCAL_API_VERIFICATION.json').write_text(json.dumps(report,indent=2),encoding='utf-8')
    print(json.dumps(report,indent=2))


if __name__=='__main__': main()
