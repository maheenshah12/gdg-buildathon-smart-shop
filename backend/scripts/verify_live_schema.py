"""Read-only schema/role probes plus no-match UPDATE permission checks.

Uses the two explicitly created test identities; never retrieves another user's
business rows. Catalog access is reported separately from API behavior.
"""
import json
import sys
from pathlib import Path
from uuid import uuid4
import httpx
sys.path.insert(0,str(Path(__file__).resolve().parents[1]))
from app.config import ROOT,settings

TABLES=['shops','products','stock','sales','suppliers','bills','bill_items','price_history','stock_movements','bill_flags','agent_actions','idempotency_keys']
RPCS=['ensure_shop','shop_execute','seed_synthetic_demo']

def main():
    cfg=settings(); local=ROOT/'.local'
    demo=json.loads((local/'demo_account.json').read_text())
    owner_token=(local/'demo_access_token.txt').read_text().strip()
    other_token=(local/'isolation_access_token.txt').read_text().strip()
    base=cfg.supabase_url.rstrip('/')+'/rest/v1'
    admin={'apikey':cfg.supabase_secret_key.get_secret_value()}
    anon={'apikey':cfg.supabase_publishable_key.get_secret_value()}
    owner={**anon,'Authorization':'Bearer '+owner_token}
    other={**anon,'Authorization':'Bearer '+other_token}
    report={'tables':{},'functions':{},'catalog':{},'all_behavior_checks_passed':True}
    with httpx.Client(timeout=20) as c:
        schema=c.get(base+'/',headers=admin); schema.raise_for_status(); spec=schema.json()
        for table in TABLES:
            field='id' if table=='shops' else 'shop_id'
            query={'select':'id',field:'eq.'+demo['shop_id'],'limit':'1'}
            statuses={}
            for role,headers in [('server',admin),('owner',owner),('other_user',other),('anonymous',anon)]:
                r=c.get(base+'/'+table,headers=headers,params=query)
                statuses[role]={'http_status':r.status_code,'visible_rows':len(r.json()) if r.is_success else None}
            # A random nonexistent row ID makes this check non-mutating even if
            # a misconfigured policy unexpectedly allows UPDATE.
            r=c.patch(base+'/'+table,headers=owner,params={'id':'eq.'+str(uuid4())},json={'id':str(uuid4())})
            statuses['owner_direct_update_http_status']=r.status_code
            statuses['columns']=sorted(spec.get('definitions',{}).get(table,{}).get('properties',{}))
            statuses['schema_visible']=('/'+table in spec.get('paths',{}))
            passed=(statuses['server']['http_status']==200 and statuses['schema_visible'] and
                statuses['anonymous']['http_status'] in (401,403) and r.status_code in (401,403) and
                (statuses['owner']['http_status']==403 if table=='idempotency_keys' else statuses['owner']['http_status']==200 and statuses['owner']['visible_rows']==1) and
                (statuses['other_user']['http_status']==403 if table=='idempotency_keys' else statuses['other_user']['http_status']==200 and statuses['other_user']['visible_rows']==0))
            statuses['passed']=passed; report['tables'][table]=statuses
            report['all_behavior_checks_passed'] &= passed
        payloads={'ensure_shop':{'p_user':demo['user_id']},
                  'shop_execute':{'p_user':demo['user_id'],'p_shop':demo['shop_id'],'p_operation':'probe_only','p_key':'read-only-probe','p_payload':{}},
                  'seed_synthetic_demo':{'p_user':demo['user_id']}}
        for rpc in RPCS:
            checks={'visible_to_server':'/rpc/'+rpc in spec.get('paths',{})}
            for role,headers in [('owner',owner),('anonymous',anon)]:
                r=c.post(base+'/rpc/'+rpc,headers=headers,json=payloads[rpc]); checks[role+'_http_status']=r.status_code
            checks['passed']=checks['visible_to_server'] and all(checks[k] in (401,403,404) for k in ['owner_http_status','anonymous_http_status'])
            report['functions'][rpc]=checks; report['all_behavior_checks_passed'] &= checks['passed']
        for catalog in ['pg_policies','pg_constraint']:
            r=c.get(base+'/'+catalog,headers={**admin,'Accept-Profile':'pg_catalog'},params={'select':'*','limit':'0'})
            report['catalog'][catalog]={'http_status':r.status_code,'accessible':r.is_success}
    report['catalog_note']='Policy/constraint definitions cannot be attested from REST when pg_catalog is not exposed. Run supabase/verify_schema_readonly.sql in SQL Editor for structural evidence; it changes nothing.'
    path=ROOT/'LIVE_SCHEMA_VERIFICATION.json'; path.write_text(json.dumps(report,indent=2),encoding='utf-8')
    print(json.dumps({'all_behavior_checks_passed':report['all_behavior_checks_passed'],'tables_checked':len(TABLES),'functions_checked':len(RPCS),'catalog':report['catalog'],'report':str(path)},indent=2))
    if not report['all_behavior_checks_passed']: raise SystemExit(1)

if __name__=='__main__': main()
