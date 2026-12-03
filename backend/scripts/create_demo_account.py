"""Explicitly authorized demo users; credentials stay in ignored local files.

Admin creation confirms the synthetic email without sending an email. A second,
empty test identity is used only to verify cross-tenant RLS. Existing users/data
are never reset or deleted. Re-running reuses this script's recorded accounts.
"""
import argparse
import json
import secrets
import sys
from pathlib import Path
from uuid import uuid4
import httpx
sys.path.insert(0,str(Path(__file__).resolve().parents[1]))
from app.config import ROOT,settings
from app.database import admin_client,execute

LOCAL=ROOT/'.local'

def ensure_account(role):
    LOCAL.mkdir(exist_ok=True)
    path=LOCAL/f'{role}_account.json'
    if path.exists():
        account=json.loads(path.read_text(encoding='utf-8'))
    else:
        account={'email':f'smartshop.{role}.{uuid4().hex[:10]}@example.com',
                 'password':'Ss!'+secrets.token_urlsafe(24)+'9a','role':role,'is_demo':True}
        path.write_text(json.dumps(account,indent=2),encoding='utf-8')
    if account.get('user_id'):
        user=admin_client().auth.admin.get_user_by_id(account['user_id']).user
        if not user or user.email!=account['email']: raise RuntimeError('Saved account does not match remote identity.')
    else:
        # Recover from an uncertain create response without making another identity.
        user=None
        for page in range(1,21):
            users=admin_client().auth.admin.list_users(page=page,per_page=100)
            user=next((u for u in users if u.email==account['email']),None)
            if user or len(users)<100: break
        if user is None:
            user=admin_client().auth.admin.create_user({'email':account['email'],'password':account['password'],
                'email_confirm':True,'user_metadata':{'is_demo':True,'purpose':'SmartShop synthetic '+role}}).user
        account['user_id']=str(user.id)
        path.write_text(json.dumps(account,indent=2),encoding='utf-8')
    cfg=settings()
    r=httpx.post(cfg.supabase_url.rstrip('/')+'/auth/v1/token?grant_type=password',
        headers={'apikey':cfg.supabase_publishable_key.get_secret_value()},
        json={'email':account['email'],'password':account['password']},timeout=20)
    if not r.is_success: raise RuntimeError(f'Demo password sign-in failed: HTTP {r.status_code}')
    token=r.json()['access_token']
    (LOCAL/f'{role}_access_token.txt').write_text(token,encoding='utf-8')
    shop=execute(admin_client().rpc('ensure_shop',{'p_user':account['user_id']}))
    account['shop_id']=shop['id']
    path.write_text(json.dumps(account,indent=2),encoding='utf-8')
    return {'role':role,'user_id':account['user_id'],'shop_id':shop['id'],'password_sign_in':True,'credentials_file':str(path)}

def main():
    parser=argparse.ArgumentParser()
    parser.add_argument('--include-isolation-account',action='store_true')
    parser.add_argument('--existing-only',action='store_true',help='Refresh saved account tokens; never create an account.')
    args=parser.parse_args()
    try:
        if args.existing_only:
            roles=['demo','isolation'] if args.include_isolation_account else ['demo']
            for role in roles:
                path=LOCAL/f'{role}_account.json'
                if not path.exists() or not json.loads(path.read_text(encoding='utf-8')).get('user_id'):
                    raise RuntimeError('An existing saved account is required; no account was created.')
        print(json.dumps(ensure_account('demo'),indent=2))
        if args.include_isolation_account: print(json.dumps(ensure_account('isolation'),indent=2))
    except Exception as e:
        print(json.dumps({'ok':False,'error_type':type(e).__name__,'status':getattr(e,'status',None)}))
        raise SystemExit(1)

if __name__=='__main__': main()
