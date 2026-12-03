from types import SimpleNamespace
import io
from uuid import uuid4
import pytest
from fastapi.testclient import TestClient
from google.genai import types
from PIL import Image
from app.main import app
from app.dependencies import context,Context
from app.schemas.models import Chat
from app.agents.orchestrator import run
from app.utils.core import DomainError,Clarification
from app.utils.media import image_bytes,audio_bytes

def response(name=None,args=None,text='Please clarify.'):
    part=types.Part(function_call=types.FunctionCall(name=name,args=args or {})) if name else types.Part.from_text(text=text)
    return SimpleNamespace(candidates=[SimpleNamespace(content=types.Content(role='model',parts=[part]))],text=text)

class AI:
    def __init__(self,*responses): self.responses=iter(responses); self.calls=0
    def generate(self,*args): self.calls+=1; return next(self.responses)

@pytest.fixture
def client(repo):
    user_id=str(uuid4())
    shop={'id':str(uuid4()),'owner_id':user_id,'name':'Synthetic test shop','location':None,
          'preferred_language':'auto','created_at':'2026-12-01T00:00:00+00:00','updated_at':'2026-12-01T00:00:00+00:00'}
    app.dependency_overrides[context]=lambda:Context(user_id,shop,repo)
    yield TestClient(app)
    app.dependency_overrides.clear()

@pytest.mark.parametrize('message',['Do kilo cheeni bechi','دو کلو چینی بیچی ہے','Sold two kilos of Sugar'])
def test_multilingual_tool_dispatch(repo,message):
    ai=AI(response('record_sale',{'items':[{'name':'Cheeni','quantity':2,'unit':'kg'}]}))
    result=run(repo,Chat(message=message,idempotency_key='test-key-123'),ai=ai)
    assert result['action']=='record_sale' and len(repo.writes)==1
    assert ai.calls==1

def test_read_then_sale(repo):
    ai=AI(response('search_products',{'query':'Cheeni'}),response('record_sale',{'items':[{'name':'Cheeni','quantity':2,'unit':'kg'}]}))
    assert run(repo,Chat(message='2 kg sugar sold',idempotency_key='test-key-123'),ai=ai)['success']

def test_ambiguous_without_write(repo):
    ai=AI(response('record_sale',{'items':[{'name':'Unknown','quantity':2,'unit':'kg'}]}))
    with pytest.raises(Clarification): run(repo,Chat(message='2 kg unknown sold',idempotency_key='test-key-123'),ai=ai)
    assert not repo.writes

def test_malformed_and_disallowed(repo):
    for ai in [AI(response('record_sale',{'items':[{'quantity':-2,'unit':'kg'}]})),AI(response('execute_sql',{'sql':'drop table sales'}))]:
        with pytest.raises(DomainError): run(repo,Chat(message='test',idempotency_key='test-key-123'),ai=ai)
    assert not repo.writes

def test_malformed_read_tool_can_correct_without_write(repo):
    ai=AI(response('get_stock',{'low_stock':None}),response('get_stock',{'search':'Cheeni'}),response(text='Current stock.'))
    result=run(repo,Chat(message='Cheeni ka stock?',idempotency_key='read-repair-123'),ai=ai)
    assert result['action']=='get_stock' and result['status']=='completed'
    assert ai.calls==3 and not repo.writes

def test_malformed_read_repair_cannot_turn_into_mutation(repo):
    ai=AI(response('get_stock',{'product_id':'unsupported'}),response('record_sale',{'items':[{'name':'Cheeni','quantity':1,'unit':'kg'}]}))
    with pytest.raises(Clarification):
        run(repo,Chat(message='Stock batao',idempotency_key='read-repair-123'),ai=ai)
    assert not repo.writes and ai.calls==2

def test_repeated_malformed_read_is_bounded(repo):
    ai=AI(response('get_stock',{'low_stock':None}),response('get_stock',{'low_stock':None}))
    with pytest.raises(Clarification):
        run(repo,Chat(message='Stock batao',idempotency_key='read-repair-123'),ai=ai)
    assert not repo.writes and ai.calls==2

def test_voice_clarification_preserves_transcript(client,repo,monkeypatch):
    from app.routes import api
    from app.schemas.models import Transcript
    monkeypatch.setattr(api,'audio_bytes',lambda raw,mime:(b'decoded test audio','audio/wav'))
    monkeypatch.setattr(api.Gemini,'transcribe',lambda *args,**kwargs:Transcript(transcript='Cheeni ka kitna stock baqi hai?',language='ur'))
    def clarify(*args,**kwargs):
        raise Clarification('Choose the product.',data={'missing_fields':['product_id']})
    monkeypatch.setattr(api.orchestrator,'run',clarify)
    r=client.post('/voice',files={'audio':('synthetic.ogg',b'test','audio/ogg')},
                  data={'language':'ur','idempotency_key':'voice-clarify-123'})
    assert r.status_code==200 and r.json()['status']=='clarification_required'
    assert r.json()['transcript']=='Cheeni ka kitna stock baqi hai?'
    assert r.json()['language']=='ur' and not repo.writes

def test_no_tool_cannot_claim_commit(repo):
    result=run(repo,Chat(message='What if I sell sugar?',idempotency_key='test-key-123'),ai=AI(response()))
    assert result['status']=='clarification_required' and not repo.writes

def test_batch_multiple_mutations_blocked(repo):
    r=response('record_sale',{'items':[{'name':'Cheeni','quantity':1,'unit':'kg'}]})
    r.candidates[0].content.parts*=2
    with pytest.raises(Clarification): run(repo,Chat(message='test',idempotency_key='test-key-123'),ai=AI(r))
    assert not repo.writes

def test_tool_cap(repo):
    ai=AI(*[response('get_stock') for _ in range(5)])
    result=run(repo,Chat(message='stock',idempotency_key='test-key-123'),ai=ai)
    assert ai.calls==5 and len(result['data']['results'])==5

def test_replay_without_ai(repo):
    repo.receipt={'transaction_id':'original'}
    ai=AI()
    result=run(repo,Chat(message='sale',idempotency_key='test-key-123'),ai=ai)
    assert result['data']['transaction_id']=='original' and not repo.writes and ai.calls==0

def test_upstream_error_no_write(repo):
    class FailedAI:
        def generate(self,*args): raise DomainError('Unavailable',503)
    with pytest.raises(DomainError): run(repo,Chat(message='sale',idempotency_key='test-key-123'),ai=FailedAI())
    assert not repo.writes

def test_health_auth_and_openapi():
    c=TestClient(app)
    assert c.get('/health').status_code==200
    for path in ['/stock','/sales','/products','/bills','/reorder','/suppliers/compare','/me','/actions/recent']:
        assert c.get(path).status_code==401
    schema=c.get('/openapi.json').json()
    assert '/voice' in schema['paths'] and '/chat' in schema['paths']

def test_dashboard_without_gemini(client):
    for path in ['/stock','/sales','/suppliers/compare','/reorder','/me','/bills']:
        r=client.get(path)
        assert r.status_code==200 and r.json()['success']

def test_invalid_requests_safe(client):
    r=client.post('/chat',json={'message':'SECRET_INPUT','idempotency_key':'bad','shop_id':'someone_else'})
    assert r.status_code==422 and 'SECRET_INPUT' not in r.text
    r=client.post('/chat',json={'message':' ','idempotency_key':'test-key-123'})
    assert r.status_code==422

def test_bad_bill_no_mutation(client,repo):
    r=client.post('/bill',files={'image':('bad.png',b'not an image','image/png')})
    assert r.status_code==422 and not repo.writes

def test_image_validation():
    b=io.BytesIO(); Image.new('RGB',(100,100),'white').save(b,format='PNG')
    raw,mime=image_bytes(b.getvalue(),'image/png')
    assert raw[:2]==b'\xff\xd8' and mime=='image/jpeg'
    with pytest.raises(DomainError): image_bytes(b.getvalue(),'image/jpeg')
    with pytest.raises(DomainError): image_bytes(b'bad','image/svg+xml')

def test_audio_signature():
    with pytest.raises(DomainError): audio_bytes(b'bad','audio/webm')

def test_cors():
    c=TestClient(app)
    r=c.options('/chat',headers={'Origin':'https://evil.example','Access-Control-Request-Method':'POST'})
    assert 'access-control-allow-origin' not in r.headers

def test_auth_verification_and_upstream(monkeypatch):
    from app import dependencies
    from supabase_auth.errors import AuthApiError
    import httpx
    class Auth:
        def get_user(self,token):
            if token=='expired': raise AuthApiError('Invalid JWT',401,'bad_jwt')
            if token=='upstream': raise httpx.ConnectError('unavailable')
            return SimpleNamespace(user=SimpleNamespace(id='verified-user'))
    monkeypatch.setattr(dependencies,'admin_client',lambda:SimpleNamespace(auth=Auth()))
    assert dependencies.authenticate('valid')=='verified-user'
    for token,status in [('expired',401),('upstream',503)]:
        with pytest.raises(DomainError) as e: dependencies.authenticate(token)
        assert e.value.code==status

@pytest.mark.parametrize('extension,mime,codec',[('wav','audio/wav','pcm_s16le'),('webm','audio/webm','libopus'),('ogg','audio/ogg','libopus'),('mp3','audio/mpeg','libmp3lame')])
def test_actual_audio_decode(tmp_path,extension,mime,codec):
    import shutil,subprocess,wave
    ffmpeg=shutil.which('ffmpeg')
    if not ffmpeg: pytest.skip('FFmpeg not installed.')
    output=tmp_path/('synthetic_tone.'+extension)
    subprocess.run([ffmpeg,'-v','error','-f','lavfi','-i','sine=frequency=440:duration=0.3','-c:a',codec,str(output)],check=True,capture_output=True,timeout=10)
    raw,kind=audio_bytes(output.read_bytes(),mime)
    assert kind=='audio/wav'
    with wave.open(io.BytesIO(raw),'rb') as w: assert w.getframerate()==16000 and w.getnchannels()==1

def test_actual_audio_duration_rejected(tmp_path,monkeypatch):
    import wave
    from app.utils import media
    from app.config import Settings
    monkeypatch.setattr(media,'settings',lambda:Settings(max_audio_duration_seconds=1))
    b=io.BytesIO()
    with wave.open(b,'wb') as w:
        w.setnchannels(1); w.setsampwidth(2); w.setframerate(16000); w.writeframes(b'\0'*64000)
    with pytest.raises(DomainError): audio_bytes(b.getvalue(),'audio/wav')
