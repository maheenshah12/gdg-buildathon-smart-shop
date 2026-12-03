import { formatPkr } from "@/lib/formatters";
const object=(value:unknown):Record<string,unknown>=>value!==null&&typeof value==="object"&&!Array.isArray(value)?value as Record<string,unknown>:{};
const rows=(value:unknown):Record<string,unknown>[]=>Array.isArray(value)?value.map(object):[];
const text=(value:unknown)=>typeof value==="string"||typeof value==="number"?String(value):"";
export function ToolResult({data,onChoose}:{data:Record<string,unknown>;onChoose?:(name:string,id:string)=>void}) {
  if(Array.isArray(data.results)) return <div className="space-y-3">{rows(data.results).map((r,i)=><ToolResult key={i} data={Array.isArray(r.data)?{inventory:r.data}:object(r.data)} onChoose={onChoose}/>)}</div>;
  if(Array.isArray(data.options)) return <div className="mt-2 space-y-2">{rows(data.options).map((p,i)=><button type="button" key={text(p.product_id??p.id)||i}
    className="block rounded-lg border bg-card p-2 text-start" onClick={()=>onChoose?.(text(p.name),text(p.product_id??p.id))}>{text(p.name)} {text(p.unit??p.base_unit)}</button>)}</div>;
  if(Array.isArray(data.inventory)) return <ul className="mt-2 space-y-1">{rows(data.inventory).map((p,i)=><li key={text(p.id)||i}>{text(p.name)}: <strong>{text(p.quantity)} {text(p.base_unit)}</strong></li>)}</ul>;
  if(data.total_pkr!==undefined) return <div className="mt-2"><strong>{formatPkr(text(data.total_pkr))}</strong><ul>{rows(data.items).map((p,i)=><li key={i}>{text(p.name)}: {text(p.quantity)} {text(p.unit)}; remaining {text(p.remaining_stock)}</li>)}</ul></div>;
  if(data.revenue!==undefined) return <p className="mt-2">Revenue: <strong>{formatPkr(text(data.revenue))}</strong> · Transactions: {text(data.transaction_count)} ({text(data.start)} – {text(data.end)})</p>;
  if(data.quantity!==undefined && data.product_id) return <p className="mt-2">Updated quantity: <strong>{text(data.quantity)}</strong></p>;
  if(Array.isArray(data.products)) return <ul className="mt-2 space-y-2">{rows(data.products).map((p,i)=>{
    const supplier=object(p.cheapest_historical_supplier??p.historical_supplier);
    return <li key={text(p.product_id)||i}><strong>{text(p.name)}</strong>{p.reorder_quantity!==undefined?` · reorder ${text(p.reorder_quantity)} ${text(p.unit)}`:""}
      {supplier.supplier_name?` · ${text(supplier.supplier_name)}: ${formatPkr(text(supplier.latest_rate))} / ${text(p.unit)} (${text(supplier.latest_date)})`:""}</li>;
  })}</ul>;
  if(Array.isArray(data.missing_fields)) return <p className="mt-2 text-xs">Please provide: {data.missing_fields.map(text).join(", ")}. Send the complete corrected command.</p>;
  return null;
}
