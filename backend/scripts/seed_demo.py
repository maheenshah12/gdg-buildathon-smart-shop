"""Non-destructive synthetic seed. Token is read from hidden prompt or environment, never CLI arguments."""
import argparse
import getpass
import json
import os
import sys
from pathlib import Path
sys.path.insert(0,str(Path(__file__).resolve().parents[1]))
from app.dependencies import authenticate
from app.database import admin_client,execute
from app.utils.core import DomainError
from scripts.demo_presentation import apply_cleanup

def main():
    parser=argparse.ArgumentParser()
    parser.add_argument('--acknowledge-synthetic',action='store_true',required=True)
    args=parser.parse_args()
    token=os.environ.get('SMARTSHOP_DEMO_ACCESS_TOKEN') or getpass.getpass('Demo user Supabase access token (hidden): ')
    try:
        user=authenticate(token)
        result=execute(admin_client().rpc('seed_synthetic_demo',{'p_user':user}))
        result['presentation'] = apply_cleanup(admin_client(), user, result['shop_id'])
        print(json.dumps(result,indent=2))
    except DomainError as e:
        print(e.message); raise SystemExit(1)

if __name__=='__main__': main()
