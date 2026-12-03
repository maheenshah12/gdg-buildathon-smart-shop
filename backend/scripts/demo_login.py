"""Sign in a real existing demo user. No signup or configuration changes."""
import getpass
import json
import sys
from pathlib import Path
sys.path.insert(0,str(Path(__file__).resolve().parents[1]))
import httpx
from app.config import settings,ROOT

def main():
    email=input('Existing demo user email: ').strip()
    password=getpass.getpass('Password (hidden): ')
    s=settings()
    try:
        r=httpx.post(s.supabase_url.rstrip('/')+'/auth/v1/token?grant_type=password',
            headers={'apikey':s.supabase_publishable_key.get_secret_value()},json={'email':email,'password':password},timeout=20)
        if not r.is_success: print('Sign-in failed. Check the user, password and email confirmation in Supabase.'); raise SystemExit(1)
        token=r.json()['access_token']
        folder=ROOT/'.local'; folder.mkdir(exist_ok=True)
        (folder/'demo_access_token.txt').write_text(token,encoding='utf-8')
        print('Access token saved to ignored .local/demo_access_token.txt. It was not printed. Treat this file as a secret; remove it after testing.')
        print("PowerShell: $env:SMARTSHOP_DEMO_ACCESS_TOKEN = Get-Content -Raw .local/demo_access_token.txt")
    except httpx.HTTPError: print('Authentication service unavailable.'); raise SystemExit(1)

if __name__=='__main__': main()
