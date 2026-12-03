"""Opt-in, bounded real Gemini tests. No hosted database mutations."""
import os
import pytest
from app.agents.gemini import Gemini
from app.agents.orchestrator import declarations
from app.config import ROOT
from google.genai import types

pytestmark=[pytest.mark.live,pytest.mark.skipif(os.environ.get('SMARTSHOP_LIVE_GEMINI')!='1',reason='Opt-in real Gemini tests.')]

def test_live_text_function_call():
    result=Gemini().generate('Use the get_stock tool to check inventory.',types.GenerateContentConfig(
        tools=[types.Tool(function_declarations=declarations())],automatic_function_calling=types.AutomaticFunctionCallingConfig(disable=True),
        tool_config=types.ToolConfig(function_calling_config=types.FunctionCallingConfig(mode='ANY',allowed_function_names=['get_stock'])),max_output_tokens=512))
    assert any(c.name=='get_stock' for c in result.function_calls or [])

def test_live_bill_image():
    raw=(ROOT/'tests'/'fixtures'/'synthetic_bill_clean.png').read_bytes()
    d=Gemini().read_bill(raw,'image/png')
    assert len(d.items)==1 and d.items[0].quantity==10 and d.items[0].unit_rate==100
    assert d.declared_total==1000

def test_live_genuine_audio():
    path=os.environ.get('SMARTSHOP_TEST_AUDIO')
    if not path: pytest.skip('No genuine Urdu/Roman Urdu speech recording supplied.')
    from pathlib import Path
    from app.utils.media import audio_bytes
    p=Path(path); mime={'.wav':'audio/wav','.webm':'audio/webm','.ogg':'audio/ogg','.mp3':'audio/mpeg'}[p.suffix.lower()]
    raw,mime=audio_bytes(p.read_bytes(),mime)
    transcript=Gemini().transcribe(raw,mime)
    assert transcript.transcript.strip()

@pytest.mark.postgres
@pytest.mark.parametrize('message',['Do kilo cheeni bechi','دو کلو چینی بیچی ہے','Sold two kilos of Sugar'])
def test_live_multilingual_agent_real_local_transaction(pg,message):
    from conftest import SQLRepo
    from app.schemas.models import Chat
    from app.agents.orchestrator import run
    from uuid import uuid4
    pid=pg.product(); pg.add(pid,'10')
    result=run(SQLRepo(pg),Chat(message=message,idempotency_key=str(uuid4())))
    assert result['action']=='record_sale' and pg.stock(pid)[0]==8

@pytest.mark.postgres
def test_live_hypothetical_does_not_write(pg):
    from conftest import SQLRepo
    from app.schemas.models import Chat
    from app.agents.orchestrator import run
    from uuid import uuid4
    pid=pg.product(); pg.add(pid,'10')
    run(SQLRepo(pg),Chat(message='What would happen if I sold two kilos of Sugar? This is hypothetical; do not record a sale.',idempotency_key=str(uuid4())))
    assert pg.stock(pid)[0]==10
    assert pg.con.execute('select count(*) from public.sales where shop_id=%s',(pg.shop,)).fetchone()[0]==0
