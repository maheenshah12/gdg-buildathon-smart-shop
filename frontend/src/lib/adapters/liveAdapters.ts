import type { HomeOverviewViewModel, StockItemViewModel, ReorderItemViewModel, SalesViewModel, SaleRecordViewModel, SupplierComparisonRowViewModel } from "@/types/ui";
import { fetchStock } from "@/lib/api/stock";
import { fetchSales } from "@/lib/api/sales";
import { fetchReorderAdvice } from "@/lib/api/reorder";
import { fetchSupplierComparison } from "@/lib/api/suppliers";
import { unwrap } from "@/lib/api/apiClient";
import { fetchActions, fetchBills, fetchSalesRange, fetchShop } from "@/lib/api/records";
import { getKarachiDateKey } from "@/lib/formatters";
import { sumDecimal } from "@/lib/decimal";

const dateBefore=(key:string,days:number)=>{const d=new Date(key+"T12:00:00Z");d.setUTCDate(d.getUTCDate()-days);return d.toISOString().slice(0,10);};
const actionLabels:Record<string,string>={record_sale:"Sale recorded",update_stock:"Inventory updated",create_bill:"Supplier bill draft saved",review_bill:"Bill review saved",confirm_bill:"Purchase confirmed",create_product:"Product created",edit_product:"Product updated"};

export async function loadStock():Promise<StockItemViewModel[]> {
  return unwrap(await fetchStock()).map(row=>({id:row.id,itemName:row.name,category:row.category||"Uncategorized",unit:row.base_unit,
    quantityOnHand:Number(row.quantity),reorderThreshold:Number(row.low_stock_threshold),
    status:row.status==="out_of_stock"?"out":row.status==="low_stock"?"low":"healthy",
    lastUpdatedUtc:row.updated_at,sellingPricePkr:row.selling_price,aliases:row.aliases}));
}
export async function loadReorder():Promise<ReorderItemViewModel[]> {
  const [report,stock]=await Promise.all([fetchReorderAdvice().then(unwrap),fetchStock().then(unwrap)]);
  return report.products.filter(p=>Number(p.reorder_quantity)>0).map((p):ReorderItemViewModel=>({id:p.product_id,itemName:p.name,
    category:stock.find(s=>s.id===p.product_id)?.category||"Uncategorized",currentStock:Number(p.current_stock),
    thresholdQty:Number(stock.find(s=>s.id===p.product_id)?.low_stock_threshold||0),unit:p.unit,
    suggestedOrderQty:Number(p.reorder_quantity),estimatedUnitCostPkr:p.historical_supplier?.latest_rate??null,
    estimatedCostPkr:p.estimated_cost,urgency:p.urgency==="critical"?"critical":p.urgency==="high"?"soon":"planned",
    backendUrgency:p.urgency,preferredSupplierLabel:p.historical_supplier?`${p.historical_supplier.supplier_name} (${p.historical_supplier.latest_date})`:"No comparable recorded supplier",
    reason:`${p.limitation} Recorded sales/day: ${p.average_daily_sales}. Stock coverage: ${p.days_remaining??"unknown"} days. Urgency: ${p.urgency}.`})).sort((a,b)=>({critical:0,high:1,medium:2,low:3}[a.backendUrgency!]-{critical:0,high:1,medium:2,low:3}[b.backendUrgency!]));
}
export async function loadHome():Promise<{overview:HomeOverviewViewModel;reorder:ReorderItemViewModel[];shopName:string}> {
  const [stock,sales,reorder,bills,actions,shop]=await Promise.all([
    fetchStock().then(unwrap),fetchSales().then(unwrap),loadReorder(),fetchBills(),fetchActions(),fetchShop()]);
  return {shopName:shop.shop.name,reorder,overview:{todaySalesPkr:sales.revenue,todayTransactionsCount:sales.transaction_count,
    totalStockItemsCount:stock.length,lowStockItemsCount:stock.filter(s=>s.status!=="in_stock").length,
    pendingBillReviewsCount:bills.filter(b=>b.status==="pending_review").length,reorderSuggestionsCount:reorder.length,
    recentActivity:actions.slice(0,6).map(a=>({id:a.id,type:a.tool_name==="record_sale"?"sale":a.tool_name.includes("bill")?"bill":"stock",
      summary:(actionLabels[a.tool_name]||a.response_message)+
        (typeof a.result_data.name==="string"?` · ${a.result_data.name}`:typeof a.result_data.product_id==="string"?` · ${stock.find(p=>p.id===a.result_data.product_id)?.name||"Product"}`:""),amountPkr:typeof a.result_data.total_pkr==="string"?a.result_data.total_pkr:null,recordedAtUtc:a.created_at}))}};
}
export async function loadSales():Promise<SalesViewModel> {
  const today=getKarachiDateKey(), weekStart=dateBefore(today,6);
  const [ledger,current,week,stock]=await Promise.all([fetchSalesRange(dateBefore(today,89),today),
    fetchSales().then(unwrap),fetchSalesRange(weekStart,today),fetchStock().then(unwrap)]);
  const names=new Map(stock.map(p=>[p.id,p.name]));
  const groups=Map.groupBy(ledger.records,r=>r.transaction_id);
  return {todayTotalPkr:current.revenue,weekTotalPkr:week.revenue,
    dailySeries:week.daily_revenue.map(p=>({dateLabel:p.date,totalPkr:Number(p.revenue)})),
    productBreakdown:ledger.top_products.map(p=>({id:p.product_id,itemName:p.name,quantityLabel:`${p.quantity} ${p.unit}`,
      totalPkr:p.revenue,sharePercent:Number(ledger.revenue)>0?Number(p.revenue)/Number(ledger.revenue)*100:0})),
    recentSales:Array.from(groups,([id,rows]):SaleRecordViewModel=>({id,summary:rows.map(r=>`${names.get(r.product_id)||"Product"} × ${r.quantity}`).join(", "),
      totalPkr:sumDecimal(rows.map(r=>r.total_amount))!,channel:rows[0].input_source==="voice"?"voice":rows[0].input_source==="text"?"text":rows[0].input_source==="synthetic_demo"?"synthetic":"manual",
      recordedAtUtc:rows[0].created_at})).sort((a,b)=>b.recordedAtUtc.localeCompare(a.recordedAtUtc))};
}
export async function loadSuppliers():Promise<{rows:SupplierComparisonRowViewModel[];limitation:string;commonProducts:number;savings:string|null;bestSupplier:string|null}> {
  const report=unwrap(await fetchSupplierComparison());
  return {rows:report.products.flatMap(p=>p.suppliers.map(s=>({id:`${p.product_id}:${s.supplier_id}`,itemName:p.name,unit:p.unit,
    supplierName:s.supplier_name,recordedAvgPricePkr:s.latest_rate,
    monthLabel:`${s.latest_date} (${report.start} – ${report.end})`,isLowestRecorded:sumDecimal([s.latest_rate])===sumDecimal([p.cheapest_historical_supplier?.latest_rate])}))),
    limitation:report.limitation,commonProducts:report.common_product_count,savings:report.potential_basket_savings,
    bestSupplier:report.basket.find(b=>b.supplier_id===report.best_historical_supplier)?.supplier_name??null};
}
