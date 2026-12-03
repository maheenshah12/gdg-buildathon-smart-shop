import hashlib
import json
import re
import unicodedata
from datetime import datetime, timezone
from decimal import Decimal, ROUND_HALF_UP
from uuid import UUID
from zoneinfo import ZoneInfo
from app.config import settings

class DomainError(Exception):
    def __init__(self, message, code=422, data=None):
        self.message, self.code, self.data = message, code, data or {}

class Clarification(DomainError):
    pass

def decimal(value):
    return Decimal(str(value))

def money(value):
    return decimal(value).quantize(Decimal('.01'), rounding=ROUND_HALF_UP)

def json_safe(value):
    if isinstance(value, (Decimal, UUID)): return str(value)
    if isinstance(value, datetime): return value.isoformat()
    if isinstance(value, dict): return {k: json_safe(v) for k,v in value.items()}
    if isinstance(value, (list, tuple)): return [json_safe(v) for v in value]
    return value

def digest(value):
    return hashlib.sha256(json.dumps(json_safe(value), sort_keys=True, ensure_ascii=False, separators=(',', ':')).encode()).hexdigest()

def normalize(value):
    value = unicodedata.normalize('NFKC', value).casefold().translate(str.maketrans('۰۱۲۳۴۵۶۷۸۹٠١٢٣٤٥٦٧٨٩', '01234567890123456789'))
    value = re.sub(r'[^\w\s.]', ' ', value)
    return ' '.join(value.split())

def today():
    return datetime.now(timezone.utc).astimezone(ZoneInfo(settings().business_timezone)).date()

def envelope(data=None, action=None, message='Completed.', status='completed'):
    return json_safe(dict(success=True, status=status, action=action, message=message, data=data if data is not None else {}))
