"use client";
import { useRef,useState } from "react";
import { AlertTriangle,CheckCircle2,ClipboardCheck,Plus,RefreshCw,Trash2 } from "lucide-react";
import { Alert,AlertDescription,AlertTitle } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card,CardContent,CardDescription,CardHeader,CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { BackendState } from "@/components/shared/BackendState";
import { confirmReviewedBill,fetchBill,reviewBill } from "@/lib/api/bill";
import { notifyDataChanged } from "@/lib/api/apiClient";
import { fetchBills,fetchProducts } from "@/lib/api/records";
import { editableBill,hasFinancialWarnings } from "@/lib/bill-review";
import { formatPkr } from "@/lib/formatters";
import { useBackendData } from "@/lib/use-backend-data";
import type { BillItemInput,BillRecord,BillReviewInput,ProductInput,StockRecord } from "@/types/api";

const loadReviewData=async()=>{const [bills,products]=await Promise.all([fetchBills(),fetchProducts()]);return {bills,products};};
const evidenceLabels:Record<string,string>={previous_rate:"Previous rate (PKR)",current_rate:"Reviewed rate (PKR)",percent:"Change (%)",missing_quantity:"Verified missing quantity",missing_value:"Missing value (PKR)",difference:"Difference (PKR)",calculated:"Calculated amount (PKR)",declared:"Declared amount (PKR)",potential_extra_cost:"Potential extra cost (PKR)",observed_rate:"Other observed rate (PKR)",date:"Observed date"};
type Props={bill:BillRecord|null;onBillChange:(bill:BillRecord)=>void};
export function BillReviewWorkspace({bill,onBillChange}:Props) {
  const state=useBackendData(loadReviewData);
  if(!state.data)return <BackendState loading={state.loading} error={state.error} onRetry={state.reload}/>;
  return <div className="space-y-5">
    <Card><CardHeader><CardTitle className="text-lg">Saved supplier bills</CardTitle><CardDescription>Choose a draft to review, or inspect a confirmed purchase.</CardDescription></CardHeader>
    <CardContent><select aria-label="Select saved bill" className="h-12 w-full rounded-xl border border-border bg-card px-3" value={bill?.id??""}
      onChange={e=>{const selected=state.data?.bills.find(b=>b.id===e.target.value);if(selected)onBillChange(selected);}}>
      <option value="">Select a bill ({state.data.bills.length})</option>
      {state.data.bills.map(b=><option key={b.id} value={b.id}>{b.document.supplier_name||"Unknown supplier"} · {b.document.invoice_number||b.document.invoice_date||"Undated"} · {b.status}</option>)}
    </select></CardContent></Card>
    {bill?<BillEditor key={`${bill.id}:${bill.version}:${bill.status}`} bill={bill} products={state.data.products} onBillChange={onBillChange}/>:<p className="text-sm text-muted-foreground">Upload an image or select a saved bill. Extraction alone never changes inventory.</p>}
  </div>;
}

function BillEditor({bill,products,onBillChange}:Props & {bill:BillRecord;products:StockRecord[]}) {
  const [draft,setDraft]=useState<BillReviewInput>(()=>editableBill(bill));
  const [dirty,setDirty]=useState(false),[busy,setBusy]=useState(false),[error,setError]=useState<string|null>(null);
  const [message,setMessage]=useState<string|null>(null),[physical,setPhysical]=useState(false),[allReceived,setAllReceived]=useState(false),[ack,setAck]=useState(false);
  const reviewRequest=useRef<{fingerprint:string;key:string}|null>(null);
  const confirmationKey=useRef<string|null>(null);
  const immutable=bill.status!=="pending_review";
  const financial=hasFinancialWarnings(bill.document);
  const setField=<K extends keyof BillReviewInput>(key:K,value:BillReviewInput[K])=>{setDraft(prev=>({...prev,[key]:value}));setDirty(true);setError(null);};
  const itemField=<K extends keyof BillItemInput>(index:number,key:K,value:BillItemInput[K])=>setField("items",draft.items.map((item,i)=>i===index?{...item,[key]:value}:item));
  const nullable=(value:string)=>value===""?null:value;
  const refresh=async()=>{const result=await fetchBill(bill.id);if(result.ok&&result.data)onBillChange(result.data.data);else setError(result.error);};
  const save=async()=>{
    setBusy(true);setError(null);setMessage(null);
    const fingerprint=JSON.stringify(draft);
    if(reviewRequest.current?.fingerprint!==fingerprint) reviewRequest.current={fingerprint,key:crypto.randomUUID()};
    try {
      const result=await reviewBill(bill.id,draft,reviewRequest.current.key);
      if(result.ok&&result.data){onBillChange(result.data.data);notifyDataChanged();}
      else setError(result.error);
    } finally {setBusy(false);}
  };
  const confirm=async()=>{
    if(dirty||!physical||(financial&&!ack)||busy)return;
    setBusy(true);setError(null);confirmationKey.current??=crypto.randomUUID();
    try {
      const result=await confirmReviewedBill(bill.id,{version:bill.version,all_items_received:allReceived,
        acknowledge_financial_warnings:ack,idempotency_key:confirmationKey.current});
      if(result.ok&&result.data){
        setMessage(result.data.message);onBillChange({...bill,status:"confirmed"});notifyDataChanged();await refresh();
      } else setError(result.error);
    } finally {setBusy(false);}
  };
  const selectProduct=(index:number,value:string)=>{
    const items=[...draft.items];const item={...items[index]};
    if(value==="__new__") {
      item.product_id=null;item.new_product={name:item.raw_product_name||"",base_unit:["kg","L","piece","packet"].includes(item.unit||"")?item.unit as ProductInput["base_unit"]:"piece",selling_price:null,low_stock_threshold:"5"};
    } else {item.product_id=value||null;item.new_product=null;}
    items[index]=item;setField("items",items);
  };
  const headerFields:[keyof BillReviewInput,string,string][]=[
    ["supplier_name","Supplier name","text"],["supplier_contact","Supplier contact","text"],["supplier_location","Supplier location","text"],
    ["invoice_number","Invoice number","text"],["invoice_date","Invoice date","date"],
    ["declared_total","Printed final total (PKR)","number"],["subtotal","Printed subtotal (PKR)","number"],
    ["discount","Discount (PKR)","number"],["tax","Tax (PKR)","number"],["other_charges","Other charges (PKR)","number"]];
  return <div className="space-y-5">
    <Alert variant={immutable?"emerald":"amber"}><ClipboardCheck className="h-4 w-4"/><AlertTitle>{immutable?"Confirmed purchase · read only":"Review extraction and count the delivery"}</AlertTitle><AlertDescription>Blank amounts are unknown. Enter zero only when a charge is absent. Only confirmed actual receipts increase stock.</AlertDescription></Alert>
    {error?<Alert variant="destructive" role="alert"><AlertTitle>Review needs attention</AlertTitle><AlertDescription>{error} <button type="button" onClick={()=>void refresh()} className="underline">Reload saved bill</button></AlertDescription></Alert>:null}
    {message?<Alert variant="emerald"><AlertDescription>{message}</AlertDescription></Alert>:null}
    <fieldset disabled={busy||immutable} className="min-w-0 space-y-5">
      <Card><CardHeader><div className="flex items-center justify-between"><CardTitle className="text-lg">Bill details</CardTitle><Badge variant="amber">{bill.status}</Badge></div><CardDescription>Correct supplier details, printed amounts and invoice units.</CardDescription></CardHeader>
      <CardContent className="space-y-5"><div className="grid gap-4 sm:grid-cols-3">{headerFields.map(([key,label,type])=><div key={key} className="space-y-1.5"><Label htmlFor={`bill-${key}`}>{label}</Label><Input id={`bill-${key}`} type={type} min={type==="number"?0:undefined} step={type==="number"?"0.0001":undefined} dir="auto"
        value={typeof draft[key]==="string"?draft[key] as string:""} onChange={e=>setField(key,nullable(e.target.value) as never)}/></div>)}</div>
      <div className="grid gap-3 sm:grid-cols-2"><div className="rounded-xl border bg-secondary/35 p-3.5"><p className="text-xs text-muted-foreground">Printed final total</p><p className="mt-1 text-lg font-bold">{formatPkr(draft.declared_total)}</p></div><div className="rounded-xl border bg-secondary/35 p-3.5"><p className="text-xs text-muted-foreground">Calculated total from saved review</p><p className="mt-1 text-lg font-bold">{formatPkr(bill.document.calculated_total)}</p></div></div>
      </CardContent></Card>
      <Card><CardHeader><CardTitle className="text-lg">Line items and actual received quantities</CardTitle><CardDescription>Keep an unverified receipt blank; a missing receipt is not automatically a short delivery.</CardDescription></CardHeader><CardContent className="space-y-4">
        {draft.items.map((item,index)=><div key={index} className="space-y-3 rounded-xl border border-border bg-secondary/25 p-4">
          <div className="flex items-center justify-between"><strong>Line {index+1}</strong><Button type="button" variant="outline" size="sm" aria-label={`Remove line ${index+1}`} onClick={()=>setField("items",draft.items.filter((_,i)=>i!==index))}><Trash2 className="h-4 w-4"/></Button></div>
          <div className="grid gap-3 sm:grid-cols-2"><div><Label>Printed product name</Label><Input aria-label={`Line ${index+1} product name`} value={item.raw_product_name??""} onChange={e=>itemField(index,"raw_product_name",nullable(e.target.value))}/></div>
          <div><Label>Match inventory product</Label><select aria-label={`Line ${index+1} inventory product`} className="h-11 w-full rounded-xl border bg-card px-3" value={item.new_product?"__new__":item.product_id??""} onChange={e=>selectProduct(index,e.target.value)}><option value="">Choose exact product</option>{products.map(p=><option key={p.id} value={p.id}>{p.name} ({p.base_unit})</option>)}<option value="__new__">Create a new product on confirmation</option></select></div></div>
          {item.new_product?<div className="grid gap-3 rounded-lg border border-emerald-200 bg-accent/40 p-3 sm:grid-cols-3"><div><Label>New product name</Label><Input aria-label={`Line ${index+1} new product name`} value={item.new_product.name} onChange={e=>itemField(index,"new_product",{...item.new_product!,name:e.target.value})}/></div><div><Label>Base unit</Label><select aria-label={`Line ${index+1} new product unit`} className="h-11 w-full rounded-xl border bg-card px-3" value={item.new_product.base_unit} onChange={e=>itemField(index,"new_product",{...item.new_product!,base_unit:e.target.value as ProductInput["base_unit"]})}>{["kg","L","piece","packet"].map(unit=><option key={unit}>{unit}</option>)}</select></div><div><Label>Selling price / base unit (optional)</Label><Input type="number" min="0" step="0.0001" aria-label={`Line ${index+1} new selling price`} value={item.new_product.selling_price??""} onChange={e=>itemField(index,"new_product",{...item.new_product!,selling_price:nullable(e.target.value)})}/></div></div>:null}
          <div className="grid gap-3 sm:grid-cols-3 lg:grid-cols-4">{([
            ["quantity","Billed quantity"],["received_quantity","Received quantity"],["unit","Invoice unit"],
            ["pack_size","Units per pack (if applicable)"],["unit_rate","Unit rate (PKR)"],["line_total","Printed line total (PKR)"],["line_discount","Line discount (PKR, optional)"],
          ] as const).map(([key,label])=><div key={key}><Label>{label}</Label><Input aria-label={`Line ${index+1} ${label}`} type={key==="unit"?"text":"number"} step={key==="unit"?undefined:"0.0001"} min={key==="unit"?undefined:0} placeholder={key==="received_quantity"?"Not verified":undefined}
            value={item[key]??""} onChange={e=>itemField(index,key,nullable(e.target.value))}/></div>)}</div>
        </div>)}
        <Button type="button" variant="outline" onClick={()=>setField("items",[...draft.items,{raw_product_name:null,product_id:null,new_product:null,quantity:null,received_quantity:null,unit:null,pack_size:null,unit_rate:null,line_total:null,line_discount:null}])}><Plus className="h-4 w-4"/>Add missing line</Button>
      </CardContent></Card>
      <Card><CardHeader><CardTitle className="text-lg">Saved checks and extraction warnings</CardTitle><CardDescription>Checks are recalculated by the backend when you save. Warnings may overlap; do not add them as separate losses.</CardDescription></CardHeader><CardContent className="space-y-3">
        {dirty?<Alert variant="amber"><AlertDescription>Unsaved corrections. Save the review to recalculate checks before confirmation.</AlertDescription></Alert>:null}
        {(bill.document.extraction_warnings??[]).map((warning,i)=><Alert key={`extract-${i}`} variant="amber"><AlertDescription>{warning}</AlertDescription></Alert>)}
        {(bill.document.flags??[]).map((flag,i)=><Alert key={i} variant={flag.severity==="high"||flag.severity==="critical"?"destructive":"amber"}><AlertTriangle className="h-4 w-4"/><AlertTitle>{flag.flag_type.replaceAll("_"," ")}</AlertTitle><AlertDescription>{flag.message}<dl className="mt-2 grid gap-1 text-xs">{Object.entries(flag.details).filter(([key,value])=>key in evidenceLabels&&(typeof value==="string"||typeof value==="number")).map(([key,value])=><div key={key} className="flex flex-wrap gap-2"><dt>{evidenceLabels[key]}:</dt><dd className="font-semibold">{String(value)}</dd></div>)}</dl></AlertDescription></Alert>)}
        {bill.document.cost_uncertain?<p className="text-sm text-amber-900">{bill.document.cost_note||"Purchase cost remains uncertain; confirmation does not assume a refund or receipt of missing goods."}</p>:null}
        <Button type="button" disabled={busy||!dirty} onClick={()=>void save()}><RefreshCw className="h-4 w-4"/>{busy?"Saving…":"Save reviewed bill"}</Button>
      </CardContent></Card>
      <Card className="border-emerald-200"><CardHeader><CardTitle className="text-lg">Verify delivery and confirm purchase</CardTitle></CardHeader><CardContent className="space-y-4">
        <label className="flex items-start gap-3 text-sm"><input type="checkbox" checked={physical} onChange={e=>setPhysical(e.target.checked)} className="mt-1"/>I physically counted the delivery and verified the quantities entered above.</label>
        <label className="flex items-start gap-3 text-sm"><input type="checkbox" checked={allReceived} onChange={e=>setAllReceived(e.target.checked)} className="mt-1"/>For lines still left blank, all billed units were received. Preserve quantities already entered.</label>
        {financial?<label className="flex items-start gap-3 text-sm text-amber-950"><input type="checkbox" checked={ack} onChange={e=>setAck(e.target.checked)} className="mt-1"/>I acknowledge the displayed financial warnings and unresolved shortages or cost uncertainty.</label>:null}
        <Button type="button" size="lg" disabled={busy||dirty||!physical||(financial&&!ack)} onClick={()=>void confirm()}><CheckCircle2 className="h-4 w-4"/>{busy?"Processing…":"Confirm purchase and update stock"}</Button>
      </CardContent></Card>
    </fieldset>
    {immutable?<Alert variant="emerald"><CheckCircle2 className="h-4 w-4"/><AlertTitle>Purchase confirmed</AlertTitle><AlertDescription>Actual received stock was recorded. This confirmed bill cannot be edited or applied again.</AlertDescription></Alert>:null}
  </div>;
}
