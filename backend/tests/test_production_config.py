"""Offline startup/CORS regression tests; no external credentials or services."""
import pytest
from app.config import Settings

def configured(**changes):
    values=dict(app_env='production',supabase_url='https://example.supabase.co',
        SUPABASE_PUBLISHABLE_KEY='synthetic-public',SUPABASE_SECRET_KEY='synthetic-secret',
        gemini_api_key='synthetic-gemini',gemini_model='configured-test-model',
        frontend_origins='https://shop.example,https://admin.example')
    values.update(changes)
    return Settings(_env_file=None,**values)

def test_production_accepts_exact_origins(): configured().validate_production()

@pytest.mark.parametrize('origin',['','*','https://*.example','http://shop.example','https://localhost',
    'https://shop.example/path','https://shop.example/','https://user:password@shop.example',
    'https://shop.example?token=secret','https://shop.example:invalid'])
def test_production_rejects_unsafe_or_local_origins(origin):
    with pytest.raises(RuntimeError) as error: configured(frontend_origins=origin).validate_production()
    assert 'password' not in str(error.value) and 'token=secret' not in str(error.value)

def test_production_missing_settings_do_not_echo_secrets():
    with pytest.raises(RuntimeError) as error: configured(gemini_model='').validate_production()
    assert 'GEMINI_MODEL' in str(error.value) and 'synthetic-secret' not in str(error.value)

def test_production_startup_and_cors(monkeypatch):
    import importlib
    from fastapi.testclient import TestClient
    from app import main
    with monkeypatch.context() as patch:
        patch.setenv('APP_ENV','production'); patch.setenv('FRONTEND_ORIGINS','https://shop.example')
        patch.setenv('GEMINI_MODEL','configured-test-model')
        patch.setenv('SUPABASE_URL','https://example.supabase.co')
        patch.setenv('SUPABASE_SECRET_KEY','synthetic-secret')
        patch.setenv('SUPABASE_PUBLISHABLE_KEY','synthetic-public')
        patch.setenv('GEMINI_API_KEY','synthetic-gemini'); patch.setenv('GEMINI_PROVIDER','developer')
        main.settings.cache_clear(); importlib.reload(main)
        try:
            with TestClient(main.app) as client:
                assert client.get('/health').status_code==200
                assert client.get('/stock').status_code==401
                for origin,expected in [('https://shop.example',200),('https://evil.example',400)]:
                    result=client.options('/voice',headers={'Origin':origin,'Access-Control-Request-Method':'POST','Access-Control-Request-Headers':'authorization,content-type'})
                    assert result.status_code==expected
                    assert result.headers.get('access-control-allow-origin')==(origin if expected==200 else None)
        finally:
            pass
    main.settings.cache_clear(); importlib.reload(main)
