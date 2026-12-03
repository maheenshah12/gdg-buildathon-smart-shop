from dataclasses import dataclass
from fastapi import Depends
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from supabase_auth.errors import AuthApiError
import httpx
from app.database import admin_client, execute, Repository
from app.utils.core import DomainError

bearer = HTTPBearer(auto_error=False)

@dataclass
class Context:
    user_id: str
    shop: dict
    repo: Repository

def authenticate(token):
    try:
        result=admin_client().auth.get_user(token)
        if not result.user: raise DomainError('Invalid access token.',401)
        return str(result.user.id)
    except AuthApiError as e:
        if getattr(e,'status',0) in (400,401,403,422): raise DomainError('Invalid or expired access token.',401) from None
        raise DomainError('Authentication service unavailable.',503) from None
    except httpx.HTTPError:
        raise DomainError('Authentication service unavailable.',503) from None

def context(credentials: HTTPAuthorizationCredentials | None = Depends(bearer)):
    if not credentials: raise DomainError('Bearer access token required.',401)
    user=authenticate(credentials.credentials)
    shop=execute(admin_client().rpc('ensure_shop',{'p_user':user}))
    return Context(user,shop,Repository(user,shop['id']))
