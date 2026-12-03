"""Install Supabase-compatible auth stubs in an isolated localhost test database only."""
import sys
from pathlib import Path
sys.path.insert(0,str(Path(__file__).resolve().parents[1]))
import psycopg
from psycopg import sql
from app.config import ROOT

DSN='host=127.0.0.1 port=55432 dbname=smartshop_test user=postgres'

def main():
    with psycopg.connect('host=127.0.0.1 port=55432 dbname=postgres user=postgres',autocommit=True) as con:
        if not con.execute("select 1 from pg_database where datname='smartshop_test'").fetchone(): con.execute('create database smartshop_test')
    with psycopg.connect(DSN,autocommit=True) as con:
        con.execute("""do $$ begin
          if not exists(select 1 from pg_roles where rolname='anon') then create role anon nologin; end if;
          if not exists(select 1 from pg_roles where rolname='authenticated') then create role authenticated nologin; end if;
          if not exists(select 1 from pg_roles where rolname='service_role') then create role service_role nologin bypassrls; end if;
        end $$;
        create schema if not exists auth;
        create table if not exists auth.users(id uuid primary key);
        create or replace function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid $$;
        grant usage on schema auth to authenticated;
        grant execute on function auth.uid() to authenticated;
        create table if not exists public.local_test_migrations(name text primary key);
        """)
        for path in sorted((ROOT/'supabase'/'migrations').glob('*.sql')):
            if con.execute('select 1 from public.local_test_migrations where name=%s',(path.name,)).fetchone(): continue
            con.execute(path.read_text(encoding='utf-8'))
            con.execute('insert into public.local_test_migrations values(%s)',(path.name,))
            print('Applied locally:',path.name)
    print('Isolated local PostgreSQL schema ready. Hosted Supabase is unchanged.')

if __name__=='__main__': main()
