import { apiRequest, unwrap } from "./apiClient";
import type { AgentAction, ApiEnvelope, BillPage, BillRecord, ShopContext, StockRecord, SalesReport } from "@/types/api";
export async function fetchShop() {return unwrap(await apiRequest<ApiEnvelope<ShopContext>>({method:"GET",path:"/me"}));}
export async function fetchActions() {return unwrap(await apiRequest<ApiEnvelope<AgentAction[]>>({method:"GET",path:"/actions/recent"}));}
export async function fetchProducts() {return unwrap(await apiRequest<ApiEnvelope<StockRecord[]>>({method:"GET",path:"/products"}));}
export async function fetchBills() {
  const records:BillRecord[]=[];
  for(let page=1;page<=1000;page++) {
    const data=unwrap(await apiRequest<ApiEnvelope<BillPage>>({method:"GET",path:"/bills",query:{page,page_size:100}}));
    records.push(...data.records);
    if(records.length>=data.total_records) return records;
  }
  throw new Error("Too many bills to display. Narrow the reporting range.");
}
export async function fetchSalesRange(start:string,end:string) {
  let report:SalesReport|null=null;
  const records:SalesReport["records"]=[];
  for(let page=1;page<=1000;page++) {
    const data=unwrap(await apiRequest<ApiEnvelope<SalesReport>>({method:"GET",path:"/sales",query:{start,end,page,page_size:200}}));
    report ??= data;
    records.push(...data.records);
    if(records.length>=data.total_records) return {...report,records};
  }
  throw new Error("Too many sales to display. Narrow the reporting range.");
}
