import json
import sys
from pathlib import Path
sys.path.insert(0,str(Path(__file__).resolve().parents[1]))
from app.main import app
from app.config import ROOT

if __name__=='__main__':
    (ROOT/'openapi.json').write_text(json.dumps(app.openapi(),indent=2,ensure_ascii=False),encoding='utf-8')
    print('Exported backend/openapi.json (no configuration values).')
