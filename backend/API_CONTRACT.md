# SmartShop API contract v1

Base local URL: `http://localhost:8000`. Paths have no prefix. `/docs` and generated `openapi.json` describe complete input schemas. Production base URL: `https://smart-shop-backend-658293569276.asia-south1.run.app`. The integrated frontend uses this canonical contract; only local development uses a same-origin proxy.

## Authentication and serialization

Every business request requires `Authorization: Bearer <supabase_access_token>`. Supabase `auth.get_user(token)` verifies the token; the server creates/gets the user's one default shop atomically. User/shop IDs are never accepted as ownership selectors. `/health`, `/docs` and `/openapi.json` are public. The frontend must never receive Gemini or Supabase server keys.

Money, quantities, rates and decimal calculations are JSON **strings** (or null for unknown). IDs are UUID strings; dates are ISO `YYYY-MM-DD`; timestamps are ISO UTC; counts, page numbers and bill versions are integers. Currency is PKR. Default daily reporting boundaries are Asia/Karachi, including UTC timestamps crossing midnight locally. Do not parse money into binary floats for frontend calculations.

Responses:

```json
{"success":true,"status":"completed","action":"record_sale","message":"Record saved.","data":{"transaction_id":"<uuid>","items":[],"total_pkr":"320.00"}}
```

`status`: `completed`, `pending_review`, `confirmed`, `cancelled`, `clarification_required`, or `error`. `action` is the operation name or null. Error responses retain the same outer keys with `success:false`; `data` contains safe details. Clarification is HTTP 200 with `success:true`, `status:clarification_required`, `action:null` and actual `options` or `missing_fields`. Clarification does not write inventory/sales; first authenticated access may provision the default shop.

| HTTP | Meaning |
|---|---|
| 200 / 201 | Success / product created |
| 401 | Missing, invalid or expired user token |
| 403 | Forbidden role when applicable |
| 404 | Missing or inaccessible resource (no ownership disclosure) |
| 409 | Retry-key conflict, insufficient stock, stale bill, duplicate identity, immutable state or unacknowledged warnings |
| 413 / 415 | Upload too large / unsupported media type |
| 422 | Invalid fields, units, quantities, totals or incomplete bill |
| 429 | Gemini rate/quota limit |
| 503 | Upstream unavailable, missing model/server settings, missing FFmpeg or schema not installed |
| 500 | Unexpected service error, with safe message |

Validation errors contain field location/type only and do not echo submitted secrets or input. HTTP retries after uncertain outcomes must retain the original idempotency key.

## Core routes

| Method/path | Request | `data` |
|---|---|---|
| `POST /chat` | JSON below | Actual tool result; reads may contain `results:[{tool,data}]` |
| `POST /voice` | Multipart `audio`, `language`, `idempotency_key` | Same as chat; top-level `transcript`, `language` |
| `POST /bill` | Multipart `image`, optional `idempotency_key` | Persisted bill and editable `document` |
| `GET /stock` | `search?`, `category?`, `low_stock=false` | Stock rows below |
| `GET /sales` | `start?`, `end?`, `product_id?`, `page=1`, `page_size=50` (1–200) | Sales report below |
| `GET /suppliers/compare` | `month=YYYY-MM` **or** `start?`, `end?` | Historical supplier/basket comparison |
| `GET /reorder` | No parameters | Reorder report |

### Chat and voice

```json
{"message":"Do kilo cheeni bechi","language":"roman_ur","idempotency_key":"sale-client-unique-001"}
```

`message`: 1–4000 characters after stripping whitespace. `language`: `auto` (default), `en`, `ur`, `roman_ur`. `idempotency_key`: 8–128 ASCII letters/digits/`_.:-`. Required for chat/voice even if a request ultimately reads only. No extra fields allowed.

Native tools: `record_sale`, `update_stock`, `read_bill`, `check_bill`, `compare_suppliers`, `get_reorder_advice`; supporting `search_products`, `get_stock`, `get_sales`, `get_recent_actions`, `get_bills`. `read_bill` in text requests directs the client to image upload. `/bill` invokes extraction/checking directly. No arbitrary SQL/network/shell tools exist.

Sale result: `transaction_id`, `total_pkr`, `items:[{product_id,name,quantity,unit,unit_price,total,remaining_stock}]`. A per-item price override is expressed per input unit and converted to base-unit price before SQL writes. Repeated items share a transaction UUID and are checked against aggregate available stock. No product is implicitly created.

Adjustment result: `product_id`, `quantity`, `cost_incomplete`; price-only results additionally contain `selling_price`. Modes are `add`, `remove`, `set`, `price`. Explicit reason required for each adjustment. Ask a fully specified command such as `Paanch kilo chawal stock mein add kar do` or `Count correction: sugar stock ab 10 kilo hai`.

Clarification example (synthetic):

```json
{"success":true,"status":"clarification_required","action":null,"message":"Choose the exact product, including package size.","data":{"options":[{"product_id":"11111111-1111-4111-8111-111111111111","name":"SYNTHETIC Pepsi 250 ml","unit":"piece"}],"missing_fields":["product_id"]}}
```

Resubmit the **complete request** with selected ID/name and missing quantities/prices; use a new logical key after clarification. There is no stored conversation/context ID. On transport retry, reuse the original request and key. Successful agent writes are scoped to `(shop, agent, key)` and the original input hash; replay happens before AI inference. A voice retry hashes original file bytes plus language and returns the committed result without retranscription (`transcript:null`, `replayed:true`) because transcripts are not retained. A changed message/file/language with a consumed key returns 409.

Voice accepts WebM/Opus (`audio/webm`, also MediaRecorder `video/webm` containing audio only), OGG, WAV and MP3. Max 10 MB and 60 seconds by default; actual signature, codec, single audio stream and decoded duration are checked. Browser audio is converted by FFmpeg to mono 16 kHz PCM WAV. No intelligible transcript means 422 and no business write.

The voice `language` hint is forwarded to transcription and command interpretation. `ur` requests Urdu script; `roman_ur` requests Latin-script Roman Urdu. The transcript preserves spoken quantities and imperative/question wording; the five supplied Urdu samples were verified against user-provided reference commands. This sample result is not a general transcription accuracy guarantee.

Voice clarification responses retain the recognized transcript and detected language. One correction of malformed model-generated read arguments is allowed within the existing tool-call limit; the correction cannot transition into a mutation. Malformed mutation arguments remain non-executable.

### Inventory rows

Array of `{id,shop_id,name,normalized_name,aliases,category,brand,base_unit,pack_size,selling_price,created_at,updated_at,quantity,average_cost,low_stock_threshold,status}`. Nullable fields: category, brand, pack size, selling price, average cost. `base_unit`: `kg|L|piece|packet`. Status: `out_of_stock` when quantity is zero; otherwise `low_stock` when at/below threshold; otherwise `in_stock`. Search matches normalized name/aliases. `GET /products` returns these rows too.

### Sales report

`{start,end,currency,records,page,page_size,total_records,revenue,transaction_count,quantities_by_unit,estimated_gross_profit_known_costs,cost_coverage,top_products,daily_revenue}`.

- `records`: `{id,shop_id,product_id,quantity,unit_price,total_amount,cost_at_sale,input_source,transaction_id,created_at}`.
- `cost_coverage`: `{known_lines,total_lines,known_revenue,complete}`. Profit is null if no line has known cost. It is computed only for known-cost lines and must not be presented as total shop profit.
- `top_products`: `{product_id,name,unit,quantity,revenue}` sorted by revenue.
- `daily_revenue`: `{date,revenue}` for every calendar day including zero-revenue days.
- Aggregates cover the entire filtered range, not just the displayed page. Defaults to today. Maximum range is 367 days.

### Supplier comparison

Default: latest 30 calendar days. `products:[{product_id,name,unit,suppliers,cheapest_historical_supplier,possible_savings_per_unit}]`. Each supplier observation has `{supplier_id,supplier_name,latest_rate,latest_date,min_rate,max_rate,weighted_average_rate,purchase_quantity,purchase_count,trend_percent}`. Weighted average uses actual received normalized quantities; if total received quantity is zero, the weighted average is null. Trend is null without a positive initial rate and at least two observations.

Top-level: `start,end,historical_only:true,quantity_basis,price_basis,products,basket_quantities,basket,common_product_count,observed_product_count,best_historical_supplier,potential_basket_savings,limitation`.

`basket_quantities` maps each common product UUID to `"1"` base unit. `basket` rows contain supplier ID/name, basket cost or null, and missing product IDs. At least two suppliers and one common product are required for an overall historical choice. Rates are not live quotes; no automatic order is placed. Ties use stable ID ordering for display and are not exclusive wins.

### Reorder report

`{lookback_days,coverage_days,safety_stock_days,products}` with each product containing `{product_id,name,unit,current_stock,observed_days,average_daily_sales,days_remaining,target_stock,reorder_quantity,urgency,historical_supplier,estimated_cost,limitation}`. Urgency: `critical|high|medium|low`. Days remaining is null without recorded velocity. Historical supplier is the comparison observation or null. Estimated cost is null without a comparable recorded rate. Zero-sale days count in the denominator. New products use fewer observed days. Quantities round up to an explicit pack multiple, whole indivisible units, or 0.001 continuous units.

## Supporting routes

| Method/path | Request | Result |
|---|---|---|
| `GET /health` | Public | `{service,alive}` only; not readiness |
| `GET /me` | Authenticated | `{user_id,shop}` |
| `GET /actions/recent` | `limit=20` (1–100) | Recent committed audit rows |
| `GET /products` | `search?` | Inventory/product array |
| `POST /products` | Product JSON, `Idempotency-Key` header | Created product, HTTP 201 |
| `PATCH /products/{product_id}` | Edit JSON, `Idempotency-Key` | Edited product |
| `GET /bills` | `page=1`, `page_size=20` (1–100) | `{records,total_records,page,page_size}` |
| `GET /bills/{bill_id}` | UUID | Persisted bill row/document |
| `PATCH /bills/{bill_id}` | Complete replacement review document + `version`, `Idempotency-Key` header | Updated bill, incremented version and recomputed flags |
| `POST /bills/{bill_id}/confirm` | Confirmation JSON below | Bill ID, status, received stock results, flags and cost uncertainty |

Supporting response `data` schemas:

- `/health`: `{service:string,alive:boolean}`.
- `/me`: `{user_id:UUID,shop:{id:UUID,owner_id:UUID,name:string,location:string|null,preferred_language:string,created_at:UTC,updated_at:UTC}}`.
- `/actions/recent`: array of `{id:UUID,shop_id:UUID,user_id:UUID,input_source:string,intent:string|null,tool_name:string,status:string,response_message:string,result_data:object,created_at:UTC}`. `result_data` is the corresponding committed operation result, using the sale, adjustment, product, bill or confirmation schemas described here. No raw audio or transcript is retained.
- `/bills`: `{records:BillRecord[],total_records:integer,page:integer,page_size:integer}`. `BillRecord` fields are listed below.
- Bill confirmation: `{bill_id:UUID,status:"confirmed",items:[{product_id:UUID,received:decimal-string,remaining_stock:decimal-string,average_cost:decimal-string|null}],flags:Flag[],cost_uncertain:boolean}`. The outer envelope status is `completed`; the confirmed business state is `data.status`.

All successful endpoint envelopes have generated OpenAPI response schemas. Flexible agent results and flag details depend on the selected tool/type as documented above and below.

Product create: `{name,aliases=[],category=null,brand=null,base_unit,pack_size=null,selling_price=null,low_stock_threshold="5"}`. Name 1–160 chars; aliases max 30; price/threshold nonnegative; pack size positive. Stock starts at zero. Product edit permits name, aliases, category, brand, selling price and threshold only; changing units/pack conversion after recorded transactions is disallowed. Null may clear category, brand or selling price; name/aliases/threshold cannot be null.

## Bill review lifecycle

`POST /bill` validates JPEG/PNG/WebP (10 MB, 20 megapixels, dimension at most 12000), auto-orients, strips metadata and resizes for inference. An SHA-256 hash of original image bytes prevents duplicate documents within a shop. Default upload key is `image:<hash>`. A supplied key cannot be reused for another image. Extraction never writes stock/history. Duplicate image upload returns its current existing bill.

The bill row has `id,shop_id,supplier_id,supplier_name,invoice_number,invoice_date,declared_total,calculated_total,subtotal,discount,tax,other_charges,status,extraction_warnings,image_hash,version,document,confirmation_result,created_at,updated_at,confirmed_at`. Nullable draft fields remain null when missing or unreadable. Status is `pending_review|confirmed|cancelled`; cancellation is reserved, with no cancellation endpoint in this MVP.

To review, send a **complete editable document**, not computed output fields. `PATCH` intentionally replaces that document so omitted optional values become null/defaults; preserve values you want to retain. Supply the current bill version:

```json
{
  "version": 1,
  "supplier_name": "Reviewed supplier",
  "supplier_contact": null,
  "supplier_location": null,
  "invoice_number": "INV-123",
  "invoice_date": "2026-12-01",
  "declared_total": "1000",
  "subtotal": "1000",
  "discount": "0",
  "tax": "0",
  "other_charges": "0",
  "extraction_warnings": [],
  "items": [{
    "raw_product_name": "Sugar", "product_id": "11111111-1111-4111-8111-111111111111",
    "new_product": null, "quantity": "10", "received_quantity": "8", "unit": "kg",
    "pack_size": null, "unit_rate": "100", "line_total": "1000", "line_discount": null
  }]
}
```

An unmatched item may have `product_id:null` plus an explicit `new_product` using the Product create schema. Never supply both. Product creation occurs only inside confirmation. Incoming received quantity is in the **same invoice unit** as billed quantity. All items must have corrected name, quantity, unit, rate, line total, product match/new product and verified receipt before confirmation. Supplier, date, declared total and discount/tax/other charges must also be known. Explicitly enter zero only when a charge is absent; do not use zero for unreadable amounts.

Computed document fields include `normalized_supplier,calculated_total,flags,cost_uncertain,cost_note`; item computed fields include `normalized_quantity,normalized_received,normalized_rate,calculated_line_total,previous_rate,price_change_percent` where available. Do not send those fields back as editable inputs.

Flags: `{flag_type,severity,message,details}`. `details.item_index` is the zero-based document item index or null for bill-level flags. It may include observed dates, supplier IDs, actual candidate IDs, old/current rates, differences, missing quantities/value and missing fields. Types: `PRICE_HIKE`, `LINE_TOTAL_MISMATCH`, `BILL_TOTAL_MISMATCH`, `POSSIBLE_OVERPRICING`, `SHORT_DELIVERY`, `DELIVERY_UNVERIFIED`, `POSSIBLE_DUPLICATE`, `UNCERTAIN_EXTRACTION`, `UNKNOWN_PRODUCT`, `OVER_DELIVERY`. Flags express potential issues requiring review. Financial warnings overlap and must not be added together as independent losses.

```json
{"version":2,"all_items_received":false,"acknowledge_financial_warnings":true,"idempotency_key":"confirm-invoice-123"}
```

Blanket `all_items_received:true` fills only missing receipt counts and preserves entered discrepancies. Financial warnings require explicit acknowledgment. A stale version returns 409. Confirmed bills are immutable and confirmation repeats return the original result without another stock increment. Supplier plus nonempty invoice number cannot be confirmed twice in a shop. The transaction atomically creates any reviewed new products/supplier, adds actual stock, updates costs, records movements/history/flags/audit and retry receipt. Unresolved financial uncertainty makes cost incomplete; it does not invent a refund or add missing goods.

## Retry scope and frontend fixtures

Direct product create/edit and review use the `Idempotency-Key` header. Chat/voice and confirmation use body/form keys as shown. Keys are scoped by shop and operation. Same committed request/key returns the original response; a different request/key conflict is 409. Bill confirmation is also intrinsically idempotent by bill ID. Bill review and confirmation enforce version checks inside PostgreSQL; frontend optimistic state must be refreshed after a 409.

`tests/fixtures/frontend_responses.synthetic.json` and `synthetic_bill_*.png` are labeled synthetic development fixtures. All live API results originate from the authenticated shop and actual services. GET dashboards do not require Gemini to be available.
