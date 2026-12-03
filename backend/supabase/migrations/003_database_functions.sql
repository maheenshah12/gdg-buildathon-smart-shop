begin;
create function public.decimal_json(value jsonb) returns jsonb
language plpgsql immutable set search_path='' as $$
declare k text; v jsonb; result jsonb;
begin
 if jsonb_typeof(value)='object' then
  result:='{}';
  for k,v in select * from jsonb_each(value) loop
   if jsonb_typeof(v)='number' and k in ('quantity','received_quantity','pack_size','selling_price','average_cost','low_stock_threshold','unit_price','total_amount','cost_at_sale','declared_total','calculated_total','subtotal','discount','tax','other_charges','unit_rate','line_total','normalized_quantity','normalized_rate','previous_rate','price_change_percent','purchase_quantity') then
    result:=result||jsonb_build_object(k,v::text);
   else result:=result||jsonb_build_object(k,public.decimal_json(v)); end if;
  end loop;
  return result;
 elsif jsonb_typeof(value)='array' then
  select coalesce(jsonb_agg(public.decimal_json(x)),'[]') into result from jsonb_array_elements(value) x;
  return result;
 else return value; end if;
end $$;
revoke all on function public.decimal_json(jsonb) from public,anon,authenticated;
create function public.ensure_shop(p_user uuid) returns jsonb
language plpgsql security definer set search_path='' as $$
declare r public.shops;
begin
 insert into public.shops(owner_id) values(p_user) on conflict(owner_id) do nothing;
 select * into strict r from public.shops where owner_id=p_user;
 return to_jsonb(r);
end $$;

-- One lock per shop intentionally serializes its small-shop writes. All inventory,
-- retry receipts and audits commit together; different shops remain independent.
create function public.shop_execute(p_user uuid,p_shop uuid,p_operation text,p_key text,p_payload jsonb)
returns jsonb language plpgsql security definer set search_path='' as $$
declare
 prior public.idempotency_keys; b public.bills; s public.stock; p public.products;
 v_hash text; v_scope text; op text; d jsonb; it jsonb; f jsonb; result jsonb; items jsonb := '[]';
 pid uuid; bid uuid; sid uuid; iid uuid; tx uuid := gen_random_uuid();
 qty numeric; rate numeric; received numeric; factor numeric; newqty numeric; total numeric:=0;
 oldcost numeric; newcost numeric; effective boolean; doc jsonb;
begin
 perform 1 from public.shops where id=p_shop and owner_id=p_user for update;
 if not found then raise exception 'Resource not found' using errcode='PT404'; end if;
 if p_key is null or length(p_key)<8 or length(p_key)>128 then raise exception 'Idempotency key required' using errcode='PT422'; end if;
 v_scope:=p_operation; op:=p_operation; d:=p_payload;
 if p_operation='agent' then
  op:=p_payload->>'tool'; d:=p_payload->'arguments'; v_hash:=p_payload->>'request_hash';
  if op not in ('record_sale','update_stock') or v_hash is null then raise exception 'Invalid agent operation' using errcode='PT422'; end if;
 else v_hash:=md5(p_payload::text); end if;
 if op='create_bill' then v_hash:=md5(p_payload->>'image_hash'); end if;
 if op='confirm_bill' then v_hash:=md5((p_payload-'document')::text); end if;
 select * into prior from public.idempotency_keys where shop_id=p_shop and operation=v_scope and idempotency_key=p_key;
 if found then
  if prior.request_hash<>v_hash then raise exception 'Idempotency key reused for different request' using errcode='PT409'; end if;
  return prior.response_data;
 end if;

 if op='create_product' then
  insert into public.products(shop_id,name,normalized_name,aliases,category,brand,base_unit,pack_size,selling_price)
  values(p_shop,d->>'name',d->>'normalized_name',array(select jsonb_array_elements_text(coalesce(d->'aliases','[]'))),d->>'category',d->>'brand',d->>'base_unit',(d->>'pack_size')::numeric,(d->>'selling_price')::numeric) returning * into p;
  insert into public.stock(shop_id,product_id,low_stock_threshold) values(p_shop,p.id,coalesce((d->>'low_stock_threshold')::numeric,5));
  result:=to_jsonb(p);
 elsif op='edit_product' then
  pid:=(d->>'product_id')::uuid;
  select * into p from public.products where shop_id=p_shop and id=pid for update;
  if not found then raise exception 'Product not found' using errcode='PT404'; end if;
  update public.products set name=coalesce(d->>'name',name), normalized_name=coalesce(d->>'normalized_name',normalized_name),
   aliases=case when d ? 'aliases' then array(select jsonb_array_elements_text(d->'aliases')) else aliases end,
   category=case when d ? 'category' then d->>'category' else category end,
   brand=case when d ? 'brand' then d->>'brand' else brand end,
   selling_price=case when d ? 'selling_price' then (d->>'selling_price')::numeric else selling_price end, updated_at=now()
   where shop_id=p_shop and id=pid returning * into p;
  if d ? 'low_stock_threshold' then update public.stock set low_stock_threshold=(d->>'low_stock_threshold')::numeric where shop_id=p_shop and product_id=pid; end if;
  result:=to_jsonb(p);
 elsif op='record_sale' then
  if coalesce(jsonb_typeof(d->'items'),'null')<>'array' then raise exception 'Sale items required' using errcode='PT422'; end if;
  if jsonb_array_length(d->'items') not between 1 and 50 then raise exception 'Invalid sale items' using errcode='PT422'; end if;
  for it in select value from jsonb_array_elements(d->'items') order by value->>'product_id' loop
   pid:=(it->>'product_id')::uuid; qty:=(it->>'quantity')::numeric;
   select * into p from public.products where shop_id=p_shop and id=pid;
   if not found then raise exception 'Product not found' using errcode='PT404'; end if;
   if qty is null or qty='NaN'::numeric or qty<=0 or (p.base_unit in ('piece','packet') and qty<>trunc(qty)) then raise exception 'Invalid quantity' using errcode='PT422'; end if;
   select * into strict s from public.stock where shop_id=p_shop and product_id=pid for update;
   rate:=coalesce((it->>'unit_price')::numeric,p.selling_price);
   if rate is null or rate='NaN'::numeric or rate<0 then raise exception 'Selling price required' using errcode='PT422'; end if;
   if s.quantity<qty then raise exception 'Insufficient stock' using errcode='PT409'; end if;
   update public.stock set quantity=quantity-qty,updated_at=now() where id=s.id;
   insert into public.sales(shop_id,product_id,quantity,unit_price,total_amount,cost_at_sale,input_source,transaction_id)
    values(p_shop,pid,qty,rate,round(qty*rate,2),s.average_cost,coalesce(d->>'input_source','text'),tx);
   insert into public.stock_movements(shop_id,product_id,movement_type,quantity_change,previous_quantity,new_quantity,reference_id,reason)
    values(p_shop,pid,'sale',-qty,s.quantity,s.quantity-qty,tx,'Sale');
   total:=total+round(qty*rate,2);
   items:=items||jsonb_build_array(jsonb_build_object('product_id',pid,'name',p.name,'quantity',qty::text,'unit',p.base_unit,'unit_price',rate::text,'total',round(qty*rate,2)::text,'remaining_stock',(s.quantity-qty)::text));
  end loop;
  result:=jsonb_build_object('transaction_id',tx,'items',items,'total_pkr',total::text);
 elsif op='update_stock' then
  pid:=(d->>'product_id')::uuid;
  select * into p from public.products where shop_id=p_shop and id=pid;
  if not found then raise exception 'Product not found' using errcode='PT404'; end if;
  if length(coalesce(d->>'reason',''))<3 then raise exception 'Adjustment reason required' using errcode='PT422'; end if;
  select * into strict s from public.stock where shop_id=p_shop and product_id=pid for update;
  if d->>'mode'='price' then
   rate:=(d->>'selling_price')::numeric;
   if rate is null or rate='NaN'::numeric or rate<0 then raise exception 'Invalid selling price' using errcode='PT422'; end if;
   update public.products set selling_price=rate,updated_at=now() where id=pid and shop_id=p_shop;
   result:=jsonb_build_object('product_id',pid,'selling_price',rate::text,'quantity',s.quantity::text);
  else
   qty:=(d->>'quantity')::numeric;
   if qty is null or qty='NaN'::numeric or qty<0 or (p.base_unit in ('piece','packet') and qty<>trunc(qty)) then raise exception 'Invalid quantity' using errcode='PT422'; end if;
   newqty:=case d->>'mode' when 'add' then s.quantity+qty when 'remove' then s.quantity-qty when 'set' then qty else null end;
   if newqty is null or newqty<0 then raise exception 'Invalid or negative resulting stock' using errcode='PT409'; end if;
   update public.stock set quantity=newqty,average_cost=case when newqty>s.quantity then null else average_cost end,updated_at=now() where id=s.id;
   insert into public.stock_movements(shop_id,product_id,movement_type,quantity_change,previous_quantity,new_quantity,reference_id,reason)
    values(p_shop,pid,'adjustment',newqty-s.quantity,s.quantity,newqty,tx,d->>'reason');
   result:=jsonb_build_object('product_id',pid,'quantity',newqty::text,'cost_incomplete',newqty>s.quantity or s.average_cost is null);
  end if;
 elsif op in ('create_bill','review_bill') then
  doc:=d->'document';
  if op='create_bill' then
   select * into b from public.bills where shop_id=p_shop and image_hash=d->>'image_hash';
   if found then
    result:=to_jsonb(b);
   else
    insert into public.bills(shop_id,document,image_hash) values(p_shop,doc,d->>'image_hash') returning * into b;
   end if;
  else
   select * into b from public.bills where shop_id=p_shop and id=(d->>'bill_id')::uuid for update;
   if not found then raise exception 'Bill not found' using errcode='PT404'; end if;
   if b.status<>'pending_review' or b.version<>(d->>'version')::integer then raise exception 'Bill changed or immutable' using errcode='PT409'; end if;
  end if;
  if result is null then
   bid:=b.id;
   delete from public.bill_flags where shop_id=p_shop and bill_id=bid;
   delete from public.bill_items where shop_id=p_shop and bill_id=bid;
   for it in select value from jsonb_array_elements(doc->'items') loop
    insert into public.bill_items(shop_id,bill_id,product_id,raw_product_name,quantity,received_quantity,unit,pack_size,unit_rate,line_total,calculated_line_total,normalized_quantity,normalized_rate,previous_rate,price_change_percent)
    values(p_shop,bid,(it->>'product_id')::uuid,it->>'raw_product_name',(it->>'quantity')::numeric,(it->>'received_quantity')::numeric,it->>'unit',(it->>'pack_size')::numeric,(it->>'unit_rate')::numeric,(it->>'line_total')::numeric,(it->>'calculated_line_total')::numeric,(it->>'normalized_quantity')::numeric,(it->>'normalized_rate')::numeric,(it->>'previous_rate')::numeric,(it->>'price_change_percent')::numeric);
   end loop;
   for f in select value from jsonb_array_elements(coalesce(doc->'flags','[]')) loop
    insert into public.bill_flags(shop_id,bill_id,flag_type,severity,message,details) values(p_shop,bid,f->>'flag_type',f->>'severity',f->>'message',f->'details');
   end loop;
   update public.bills set document=doc,supplier_name=doc->>'supplier_name',invoice_number=doc->>'invoice_number',invoice_date=(doc->>'invoice_date')::date,
    declared_total=(doc->>'declared_total')::numeric,calculated_total=(doc->>'calculated_total')::numeric,subtotal=(doc->>'subtotal')::numeric,
    discount=(doc->>'discount')::numeric,tax=(doc->>'tax')::numeric,other_charges=(doc->>'other_charges')::numeric,
    extraction_warnings=coalesce(doc->'extraction_warnings','[]'),version=case when op='review_bill' then b.version+1 else b.version end,updated_at=now()
    where id=bid and shop_id=p_shop returning * into b;
   result:=to_jsonb(b);
  end if;
 elsif op='confirm_bill' then
  select * into b from public.bills where shop_id=p_shop and id=(d->>'bill_id')::uuid for update;
  if not found then raise exception 'Bill not found' using errcode='PT404'; end if;
  if b.status='confirmed' then
   insert into public.idempotency_keys(shop_id,operation,idempotency_key,request_hash,response_data) values(p_shop,v_scope,p_key,v_hash,b.confirmation_result);
   return b.confirmation_result;
  end if;
  if b.status<>'pending_review' or b.version<>(d->>'version')::integer then raise exception 'Bill changed or immutable' using errcode='PT409'; end if;
  doc:=d->'document'; bid:=b.id;
  if nullif(trim(doc->>'supplier_name'),'') is null or doc->>'invoice_date' is null or doc->>'declared_total' is null
    or doc->>'discount' is null or doc->>'tax' is null or doc->>'other_charges' is null or jsonb_array_length(doc->'items')=0 then
   raise exception 'Complete required bill fields before confirmation' using errcode='PT422'; end if;
  if exists(select 1 from jsonb_array_elements(doc->'flags') x where x->>'severity'='warning') and not coalesce((d->>'acknowledge_financial_warnings')::boolean,false) then
   raise exception 'Acknowledge unresolved financial warnings' using errcode='PT409'; end if;
  insert into public.suppliers(shop_id,name,normalized_name,contact,location)
   values(p_shop,doc->>'supplier_name',doc->>'normalized_supplier',doc->>'supplier_contact',doc->>'supplier_location')
   on conflict(shop_id,normalized_name) do update set contact=coalesce(excluded.contact,public.suppliers.contact),location=coalesce(excluded.location,public.suppliers.location) returning id into sid;
  if exists(select 1 from public.bills where shop_id=p_shop and supplier_id=sid and lower(invoice_number)=lower(doc->>'invoice_number') and status='confirmed' and id<>bid) then
   raise exception 'Invoice already confirmed' using errcode='PT409'; end if;
  delete from public.bill_flags where shop_id=p_shop and bill_id=bid;
  delete from public.bill_items where shop_id=p_shop and bill_id=bid;
  for it in select value from jsonb_array_elements(doc->'items') loop
   pid:=(it->>'product_id')::uuid;
   if pid is null and jsonb_typeof(it->'new_product')='object' then
    insert into public.products(shop_id,name,normalized_name,aliases,category,brand,base_unit,pack_size,selling_price)
    values(p_shop,it->'new_product'->>'name',it->'new_product'->>'normalized_name',array(select jsonb_array_elements_text(it->'new_product'->'aliases')),it->'new_product'->>'category',it->'new_product'->>'brand',it->'new_product'->>'base_unit',(it->'new_product'->>'pack_size')::numeric,(it->'new_product'->>'selling_price')::numeric) returning id into pid;
    insert into public.stock(shop_id,product_id,low_stock_threshold) values(p_shop,pid,coalesce((it->'new_product'->>'low_stock_threshold')::numeric,5));
   end if;
   select * into p from public.products where shop_id=p_shop and id=pid;
   if not found then raise exception 'Reviewed product required' using errcode='PT422'; end if;
   qty:=(it->>'normalized_quantity')::numeric; received:=(it->>'normalized_received')::numeric; rate:=(it->>'normalized_rate')::numeric;
   if qty is null or qty='NaN'::numeric or qty<=0 or received is null or received='NaN'::numeric or received<0 or rate is null or rate='NaN'::numeric or rate<0 or (p.base_unit in ('piece','packet') and received<>trunc(received)) then
    raise exception 'Invalid reviewed quantity or rate' using errcode='PT422'; end if;
   select * into strict s from public.stock where shop_id=p_shop and product_id=pid for update;
   newqty:=s.quantity+received;
   -- Invoice unit cost on received goods; unresolved financial discrepancies make cost unknown.
   effective:=coalesce((doc->>'cost_uncertain')::boolean,false);
   newcost:=case when newqty=0 then s.average_cost when received=0 then s.average_cost
    when effective or (s.quantity>0 and s.average_cost is null) then null
    else round((s.quantity*coalesce(s.average_cost,0)+received*rate)/newqty,4) end;
   update public.stock set quantity=newqty,average_cost=newcost,updated_at=now() where id=s.id;
   insert into public.bill_items(shop_id,bill_id,product_id,raw_product_name,quantity,received_quantity,unit,pack_size,unit_rate,line_total,calculated_line_total,normalized_quantity,normalized_rate,previous_rate,price_change_percent)
    values(p_shop,bid,pid,it->>'raw_product_name',(it->>'quantity')::numeric,(it->>'received_quantity')::numeric,it->>'unit',(it->>'pack_size')::numeric,(it->>'unit_rate')::numeric,(it->>'line_total')::numeric,(it->>'calculated_line_total')::numeric,qty,rate,(it->>'previous_rate')::numeric,(it->>'price_change_percent')::numeric) returning id into iid;
   insert into public.price_history(shop_id,product_id,supplier_id,bill_item_id,unit_rate,purchase_quantity,purchase_date)
    values(p_shop,pid,sid,iid,rate,received,(doc->>'invoice_date')::date);
   insert into public.stock_movements(shop_id,product_id,movement_type,quantity_change,previous_quantity,new_quantity,reference_id,reason)
    values(p_shop,pid,'purchase',received,s.quantity,newqty,bid,'Reviewed supplier bill; actual receipts');
   items:=items||jsonb_build_array(jsonb_build_object('product_id',pid,'received',received::text,'remaining_stock',newqty::text,'average_cost',newcost::text));
  end loop;
  for f in select value from jsonb_array_elements(doc->'flags') loop
   insert into public.bill_flags(shop_id,bill_id,flag_type,severity,message,details) values(p_shop,bid,f->>'flag_type',f->>'severity',f->>'message',f->'details');
  end loop;
  result:=jsonb_build_object('bill_id',bid,'status','confirmed','items',items,'flags',doc->'flags','cost_uncertain',doc->'cost_uncertain');
  update public.bills set status='confirmed',supplier_id=sid,document=doc,confirmed_at=now(),updated_at=now(),version=version+1,confirmation_result=result where shop_id=p_shop and id=bid;
 else raise exception 'Unknown operation' using errcode='PT422';
 end if;
 result:=public.decimal_json(result);
 insert into public.agent_actions(shop_id,user_id,input_source,intent,tool_name,status,response_message,result_data)
 values(p_shop,p_user,coalesce(d->>'input_source','api'),op,op,'completed','Committed.',result);
 insert into public.idempotency_keys(shop_id,operation,idempotency_key,request_hash,response_data) values(p_shop,v_scope,p_key,v_hash,result);
 return result;
end $$;
revoke all on function public.ensure_shop(uuid) from public, anon, authenticated;
revoke all on function public.shop_execute(uuid,uuid,text,text,jsonb) from public, anon, authenticated;
grant execute on function public.ensure_shop(uuid) to service_role;
grant execute on function public.shop_execute(uuid,uuid,text,text,jsonb) to service_role;
commit;
