-- Apply in Supabase SQL Editor, in order. No destructive reset statements.
begin;
create extension if not exists pgcrypto;
create table public.shops (
 id uuid primary key default gen_random_uuid(), owner_id uuid not null unique references auth.users(id),
 name text not null default 'My SmartShop', location text, preferred_language text not null default 'auto',
 created_at timestamptz not null default now(), updated_at timestamptz not null default now()
);
create table public.products (
 id uuid primary key default gen_random_uuid(), shop_id uuid not null references public.shops(id),
 name text not null check(length(name) between 1 and 160), normalized_name text not null,
 aliases text[] not null default '{}', category text, brand text,
 base_unit text not null check(base_unit in ('piece','packet','kg','L')),
 pack_size numeric(18,4) check(pack_size > 0), selling_price numeric(18,4) check(selling_price >= 0),
 created_at timestamptz not null default now(), updated_at timestamptz not null default now(),
 unique(shop_id,id), unique(shop_id,normalized_name)
);
create table public.stock (
 id uuid primary key default gen_random_uuid(), shop_id uuid not null, product_id uuid not null,
 quantity numeric(18,4) not null default 0 check(quantity >= 0), average_cost numeric(18,4) check(average_cost >= 0),
 low_stock_threshold numeric(18,4) not null default 5 check(low_stock_threshold >= 0), updated_at timestamptz not null default now(),
 unique(shop_id,product_id), foreign key(shop_id,product_id) references public.products(shop_id,id)
);
create table public.sales (
 id uuid primary key default gen_random_uuid(), shop_id uuid not null, product_id uuid not null,
 quantity numeric(18,4) not null check(quantity > 0), unit_price numeric(18,4) not null check(unit_price >= 0),
 total_amount numeric(18,2) not null check(total_amount >= 0), cost_at_sale numeric(18,4),
 input_source text not null, transaction_id uuid not null, created_at timestamptz not null default now(),
 foreign key(shop_id,product_id) references public.products(shop_id,id)
);
create table public.suppliers (
 id uuid primary key default gen_random_uuid(), shop_id uuid not null references public.shops(id),
 name text not null, normalized_name text not null, contact text, location text,
 created_at timestamptz not null default now(), unique(shop_id,id), unique(shop_id,normalized_name)
);
create table public.bills (
 id uuid primary key default gen_random_uuid(), shop_id uuid not null references public.shops(id), supplier_id uuid,
 supplier_name text, invoice_number text, invoice_date date, declared_total numeric(18,2), calculated_total numeric(18,2),
 subtotal numeric(18,2), discount numeric(18,2), tax numeric(18,2), other_charges numeric(18,2),
 status text not null default 'pending_review' check(status in ('pending_review','confirmed','cancelled')),
 extraction_warnings jsonb not null default '[]', image_hash text, version integer not null default 1,
 document jsonb not null, confirmation_result jsonb,
 created_at timestamptz not null default now(), updated_at timestamptz not null default now(), confirmed_at timestamptz,
 unique(shop_id,id), unique(shop_id,image_hash), foreign key(shop_id,supplier_id) references public.suppliers(shop_id,id)
);
create unique index confirmed_invoice_identity on public.bills(shop_id,supplier_id,lower(invoice_number))
 where status='confirmed' and nullif(trim(invoice_number),'') is not null;
create table public.bill_items (
 id uuid primary key default gen_random_uuid(), bill_id uuid not null, shop_id uuid not null, product_id uuid,
 raw_product_name text, quantity numeric(18,4) check(quantity > 0), received_quantity numeric(18,4) check(received_quantity >= 0),
 unit text, pack_size numeric(18,4), unit_rate numeric(18,4) check(unit_rate >= 0), line_total numeric(18,2),
 calculated_line_total numeric(18,2), normalized_quantity numeric(18,4), normalized_rate numeric(18,4),
 previous_rate numeric(18,4), price_change_percent numeric(18,4), created_at timestamptz not null default now(),
 unique(shop_id,id), unique(shop_id,bill_id,id),
 foreign key(shop_id,bill_id) references public.bills(shop_id,id), foreign key(shop_id,product_id) references public.products(shop_id,id)
);
create table public.price_history (
 id uuid primary key default gen_random_uuid(), shop_id uuid not null, product_id uuid not null, supplier_id uuid not null,
 bill_item_id uuid not null unique, unit_rate numeric(18,4) not null check(unit_rate >= 0),
 purchase_quantity numeric(18,4) not null check(purchase_quantity >= 0), purchase_date date not null,
 created_at timestamptz not null default now(), foreign key(shop_id,product_id) references public.products(shop_id,id),
 foreign key(shop_id,supplier_id) references public.suppliers(shop_id,id), foreign key(shop_id,bill_item_id) references public.bill_items(shop_id,id)
);
create table public.stock_movements (
 id uuid primary key default gen_random_uuid(), shop_id uuid not null, product_id uuid not null,
 movement_type text not null check(movement_type in ('purchase','sale','adjustment')),
 quantity_change numeric(18,4) not null, previous_quantity numeric(18,4) not null check(previous_quantity >= 0),
 new_quantity numeric(18,4) not null check(new_quantity >= 0), reference_id uuid, reason text not null,
 created_at timestamptz not null default now(), check(new_quantity=previous_quantity+quantity_change),
 foreign key(shop_id,product_id) references public.products(shop_id,id)
);
create table public.bill_flags (
 id uuid primary key default gen_random_uuid(), shop_id uuid not null, bill_id uuid not null, bill_item_id uuid,
 flag_type text not null, severity text not null, message text not null, details jsonb not null default '{}',
 created_at timestamptz not null default now(), foreign key(shop_id,bill_id) references public.bills(shop_id,id),
 foreign key(shop_id,bill_id,bill_item_id) references public.bill_items(shop_id,bill_id,id)
);
create table public.agent_actions (
 id uuid primary key default gen_random_uuid(), shop_id uuid not null references public.shops(id), user_id uuid not null references auth.users(id),
 input_source text not null, intent text, tool_name text not null, status text not null, response_message text not null,
 result_data jsonb not null, created_at timestamptz not null default now()
);
create table public.idempotency_keys (
 id uuid primary key default gen_random_uuid(), shop_id uuid not null references public.shops(id), operation text not null,
 idempotency_key text not null check(length(idempotency_key) between 8 and 128), request_hash text not null,
 response_data jsonb not null, created_at timestamptz not null default now(), unique(shop_id,operation,idempotency_key)
);
create index sales_shop_date on public.sales(shop_id,created_at);
create index history_comparison on public.price_history(shop_id,product_id,purchase_date desc);
create index bills_shop_date on public.bills(shop_id,created_at desc);
create index movements_shop_product on public.stock_movements(shop_id,product_id,created_at);
create index actions_shop_date on public.agent_actions(shop_id,created_at desc);
commit;
