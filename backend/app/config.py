from functools import lru_cache
from pathlib import Path
from decimal import Decimal
from urllib.parse import urlsplit
from pydantic import AliasChoices, Field, SecretStr
from pydantic_settings import BaseSettings, SettingsConfigDict

ROOT = Path(__file__).resolve().parents[1]

class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_file=ROOT / '.env', env_file_encoding='utf-8-sig', extra='ignore')
    app_env: str = 'development'
    app_name: str = 'SmartShop'
    port: int = 8000
    supabase_url: str = ''
    supabase_publishable_key: SecretStr = Field(default=SecretStr(''), validation_alias=AliasChoices('SUPABASE_PUBLISHABLE_KEY', 'SUPABASE_ANON_KEY'))
    supabase_secret_key: SecretStr = Field(default=SecretStr(''), validation_alias=AliasChoices('SUPABASE_SECRET_KEY', 'SUPABASE_SERVICE_ROLE_KEY'))
    gemini_api_key: SecretStr = SecretStr('')
    gemini_provider: str = 'developer'
    gemini_model: str = ''
    google_cloud_project: str = ''
    google_cloud_location: str = 'global'
    frontend_origins: str = 'http://localhost:3000'
    business_timezone: str = 'Asia/Karachi'
    default_currency: str = 'PKR'
    price_hike_threshold_percent: Decimal = Decimal('5')
    bill_rounding_tolerance_pkr: Decimal = Decimal('1')
    sales_lookback_days: int = Field(30, ge=1, le=366)
    reorder_coverage_days: int = Field(7, ge=1, le=365)
    safety_stock_days: int = Field(2, ge=0, le=90)
    supplier_lookback_days: int = Field(30, ge=1, le=366)
    max_agent_tool_calls: int = Field(5, ge=1, le=10)
    max_image_size_mb: int = Field(10, ge=1, le=20)
    max_audio_size_mb: int = Field(10, ge=1, le=20)
    max_audio_duration_seconds: int = Field(60, ge=1, le=120)

    def validate_production(self):
        """Fail startup safely instead of deploying with local CORS/default settings."""
        if self.app_env != 'production': return
        missing=[]
        for name in ('supabase_url','supabase_publishable_key','supabase_secret_key','gemini_model'):
            value=getattr(self,name)
            if isinstance(value,SecretStr): value=value.get_secret_value()
            if not value: missing.append(name.upper())
        if self.gemini_provider=='developer' and not self.gemini_api_key.get_secret_value(): missing.append('GEMINI_API_KEY')
        if self.gemini_provider=='vertex' and not self.google_cloud_project: missing.append('GOOGLE_CLOUD_PROJECT')
        if self.gemini_provider not in ('developer','vertex'): missing.append('GEMINI_PROVIDER')
        if missing: raise RuntimeError('Production configuration missing or invalid: '+', '.join(missing))
        if urlsplit(self.supabase_url).scheme!='https': raise RuntimeError('Production SUPABASE_URL must use HTTPS.')
        origins=[o.strip() for o in self.frontend_origins.split(',')]
        for origin in origins:
            try:
                parsed=urlsplit(origin); port=parsed.port
                valid=(parsed.scheme=='https' and bool(parsed.hostname) and parsed.hostname not in ('localhost','127.0.0.1','::1')
                       and '*' not in origin and not parsed.username and not parsed.password
                       and not parsed.path and not parsed.query and not parsed.fragment)
            except ValueError: valid=False
            if not valid: raise RuntimeError('Production FRONTEND_ORIGINS must contain exact HTTPS origins without paths, credentials or wildcards.')

@lru_cache
def settings():
    return Settings()
