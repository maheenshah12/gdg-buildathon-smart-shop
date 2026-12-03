"""Create visibly synthetic deterministic invoice fixtures, not real supplier documents."""
import json
from pathlib import Path
import sys
sys.path.insert(0,str(Path(__file__).resolve().parents[1]))
from PIL import Image,ImageDraw,ImageFont
from app.config import ROOT
from app.utils.core import today

def main():
    target=ROOT/'tests'/'fixtures'; target.mkdir(parents=True,exist_ok=True)
    try: font=ImageFont.truetype('arial.ttf',28); title=ImageFont.truetype('arial.ttf',40)
    except OSError: font=ImageFont.load_default(size=28); title=ImageFont.load_default(size=40)
    for name,rate,total in [('clean',100,1000),('arithmetic_error',100,1200),('price_hike',125,1250)]:
        im=Image.new('RGB',(1100,900),'white'); draw=ImageDraw.Draw(im)
        lines=['SYNTHETIC DEMO - NOT A REAL BILL','Fictional Noor Wholesale',f'Invoice: SYNTHETIC-{name.upper()}',f'Date: {today()}',
               'Item               Quantity    Unit rate     Line total',f'Demo Sugar       10 kg       PKR {rate}       PKR {rate*10}',f'Subtotal: PKR {rate*10}',
               'Discount: 0     Tax: 0     Other charges: 0',f'TOTAL: PKR {total}','Physical delivery: NOT VERIFIED']
        for i,line in enumerate(lines): draw.text((35,35+i*75),line,fill='black',font=title if i==0 else font)
        im.save(target/f'synthetic_bill_{name}.png')
    fixtures={'is_demo':True,'note':'Synthetic frontend fixtures, not live data.',
        'stock':{'success':True,'status':'completed','action':'get_stock','message':'Completed.','data':[{'id':'11111111-1111-4111-8111-111111111111','name':'SYNTHETIC Sugar','quantity':'2.0000','base_unit':'kg','selling_price':'160.0000','average_cost':None,'low_stock_threshold':'5.0000','status':'low_stock'}]},
        'clarification':{'success':True,'status':'clarification_required','action':None,'message':'Choose the exact package size.','data':{'options':[{'product_id':'11111111-1111-4111-8111-111111111111','name':'SYNTHETIC Pepsi 250 ml'}]}},
        'sale':{'success':True,'status':'completed','action':'record_sale','message':'Record saved.','data':{'transaction_id':'22222222-2222-4222-8222-222222222222','total_pkr':'320.00','items':[{'name':'SYNTHETIC Sugar','quantity':'2','unit':'kg','unit_price':'160','remaining_stock':'8'}]}},
        'error':{'success':False,'status':'error','action':None,'message':'Conflict: insufficient stock.','data':{}}}
    (target/'frontend_responses.synthetic.json').write_text(json.dumps(fixtures,indent=2),encoding='utf-8')
    print('Created 3 labeled synthetic PNG bills and frontend JSON fixtures.')

if __name__=='__main__': main()
