import test from "node:test";
import assert from "node:assert/strict";
import {sumDecimal} from "../src/lib/decimal.ts";
import {editableBill,hasFinancialWarnings} from "../src/lib/bill-review.ts";

const draft=()=>({id:"synthetic-bill",shop_id:"synthetic-shop",version:2,status:"pending_review",created_at:"2026-12-03T00:00:00Z",
  document:{supplier_name:"Synthetic supplier",supplier_contact:null,supplier_location:null,invoice_number:"SYNTHETIC-TEST",invoice_date:"2026-12-03",
    declared_total:"1250.00",subtotal:"1250.00",discount:"0",tax:"0",other_charges:"0",extraction_warnings:[],
    calculated_total:"1250.00",flags:[],cost_uncertain:false,
    items:[{raw_product_name:"Synthetic sugar",product_id:"synthetic-product",new_product:null,quantity:"10",received_quantity:null,unit:"kg",pack_size:null,
      unit_rate:"125",line_total:"1250",line_discount:null,normalized_quantity:"10",previous_rate:"100"}]}});
test("financial subtotal preserves decimal precision",()=>assert.equal(sumDecimal(["0.10","0.20"]),"0.3000"));
test("financial subtotal preserves large values",()=>assert.equal(sumDecimal(["999999999999.9999","0.0001"]),"1000000000000.0000"));
test("unknown prices remain unknown",()=>assert.equal(sumDecimal([null,undefined]),null));
test("malformed money is rejected instead of displayed as zero",()=>assert.throws(()=>sumDecimal(["NaN"])));
test("review preserves unverified receipts and removes computed fields",()=>{
  const payload=editableBill(draft());
  assert.equal(payload.version,2);assert.equal(payload.items[0].received_quantity,null);
  for(const name of ["flags","calculated_total","cost_uncertain"])assert.equal(name in payload,false);
  for(const name of ["normalized_quantity","previous_rate"])assert.equal(name in payload.items[0],false);
});
test("review preserves explicit short receipt quantities",()=>{
  const bill=draft();bill.document.items[0].received_quantity="8";
  assert.equal(editableBill(bill).items[0].received_quantity,"8");
});
test("financial warnings require explicit acknowledgment; unverified delivery alone does not",()=>{
  const bill=draft();bill.document.flags=[{flag_type:"DELIVERY_UNVERIFIED",message:"Count delivery",severity:"warning",details:{}}];
  assert.equal(hasFinancialWarnings(bill.document),false);
  bill.document.flags.push({flag_type:"SHORT_DELIVERY",message:"Two units short",severity:"warning",details:{}});
  assert.equal(hasFinancialWarnings(bill.document),true);
});
test("extraction uncertainty can be acknowledged when required by the backend",()=>{
  const bill=draft();bill.document.flags=[{flag_type:"UNCERTAIN_EXTRACTION",message:"Review uncertainty",severity:"warning",details:{}}];
  assert.equal(hasFinancialWarnings(bill.document),true);
});

// Run config in separate processes so production/development checks are isolated.
const {execFileSync} = await import("node:child_process");
const configUrl = new URL("../src/lib/public-config.ts", import.meta.url).href;
function publicSettings(mode, overrides = {}) {
  const script = `import * as settings from ${JSON.stringify(configUrl)}; console.log(JSON.stringify(settings));`;
  return JSON.parse(execFileSync(process.execPath, ["--input-type=module", "-e", script], {
    encoding: "utf8",
    env: {...process.env, NODE_ENV: mode, NEXT_PUBLIC_API_BASE_URL: "", NEXT_PUBLIC_SUPABASE_URL: "", NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: "", ...overrides},
  }));
}
const verifiedApi = "https://smart-shop-backend-us.onrender.com";
const verifiedSupabase = "https://iydbuqrreozrgxlutnnr.supabase.co";
const verifiedPublicKey = "sb_publishable_xUptNzF_k-2Ri4nq201_aA_U-zjMTyv";

test("production ignores obsolete Singapore backend and Supabase overrides", () => {
  const settings = publicSettings("production", {
    NEXT_PUBLIC_API_BASE_URL: "https://smart-shop-backend-2hx8.onrender.com",
    NEXT_PUBLIC_SUPABASE_URL: "https://obsolete-project.supabase.co",
    NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: "obsolete-public-key",
  });
  assert.equal(settings.PUBLIC_API_URL, verifiedApi);
  assert.equal(settings.PUBLIC_SUPABASE_URL, verifiedSupabase);
  assert.equal(settings.PUBLIC_SUPABASE_PUBLISHABLE_KEY, verifiedPublicKey);
});

test("production ignores localhost overrides", () => {
  const settings = publicSettings("production", {NEXT_PUBLIC_API_BASE_URL: "http://localhost:8000"});
  assert.equal(settings.PUBLIC_API_URL, verifiedApi);
  assert.equal(settings.PUBLIC_SUPABASE_URL, verifiedSupabase);
});

test("development defaults to Render and keeps its verified Supabase pair", () => {
  const settings = publicSettings("development", {NEXT_PUBLIC_SUPABASE_URL: "https://obsolete-project.supabase.co", NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: "obsolete-public-key"});
  assert.equal(settings.PUBLIC_API_URL, verifiedApi);
  assert.equal(settings.PUBLIC_SUPABASE_URL, verifiedSupabase);
  assert.equal(settings.PUBLIC_SUPABASE_PUBLISHABLE_KEY, verifiedPublicKey);
});

test("explicit local development backend and public project settings still work", () => {
  const settings = publicSettings("development", {NEXT_PUBLIC_API_BASE_URL: " http://localhost:8000/ ", NEXT_PUBLIC_SUPABASE_URL: "https://local-test-project.supabase.co", NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: "local-test-public-key"});
  assert.equal(settings.PUBLIC_API_URL, "http://localhost:8000");
  assert.equal(settings.PUBLIC_SUPABASE_URL, "https://local-test-project.supabase.co");
  assert.equal(settings.PUBLIC_SUPABASE_PUBLISHABLE_KEY, "local-test-public-key");
});
