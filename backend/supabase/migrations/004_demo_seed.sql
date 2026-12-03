-- Optional but recommended: a single atomic, repeatable, explicitly synthetic demo seed.
-- No production route exposes this function. The CLI verifies a real access token first.
begin;
create function public.seed_synthetic_demo(p_user uuid) returns jsonb
language plpgsql security definer set search_path='' as $$
declare
 shop uuid; ids uuid[]:='{}'; pid uuid; result jsonb; doc jsonb; it jsonb; itemlist jsonb; b jsonb; sale jsonb;
 names text[]:=array['Sugar','Rice','Flour','Salt','Cooking Oil','Tea','Milk','Lentils','Chickpeas','Spices','Pepsi 250 ml','Pepsi 1.5 L','Water 500 ml','Juice 1 L','Biscuits','Soap','Shampoo','Toothpaste','Detergent','Noodles','Bread','Eggs','Butter','Yogurt','Coffee'];
 unit text; i integer; j integer; rate numeric; q numeric; dt date; stamp timestamptz; supplier text; receipt numeric;
begin
 shop:=(public.ensure_shop(p_user)->>'id')::uuid;
 perform 1 from public.shops where id=shop and owner_id=p_user for update;
 if exists(select 1 from public.idempotency_keys where shop_id=shop and operation='synthetic_demo' and idempotency_key='smartshop-demo-v1') then
  return (select response_data from public.idempotency_keys where shop_id=shop and operation='synthetic_demo' and idempotency_key='smartshop-demo-v1');
 end if;
 for i in 1..25 loop
  unit:=case when i<=4 or i between 8 and 10 then 'kg' when i=5 then 'L' else 'piece' end;
  result:=public.shop_execute(p_user,shop,'create_product','demo-product-'||i,jsonb_build_object('name','SYNTHETIC DEMO '||names[i],'normalized_name','synthetic demo '||lower(names[i]),'aliases',case i when 1 then '["Demo Cheeni","Demo Chini","ڈیمو چینی"]'::jsonb when 2 then '["Demo Chawal","ڈیمو چاول"]'::jsonb else '[]'::jsonb end,'category','SYNTHETIC_DEMO','base_unit',unit,'selling_price','180','low_stock_threshold','5'));
  pid:=(result->>'id')::uuid; ids:=array_append(ids,pid);
  update public.products set created_at=now()-interval '85 days' where id=pid and shop_id=shop;
 end loop;
 for i in 1..30 loop
  supplier:=(array['SYNTHETIC Noor Wholesale' ,'SYNTHETIC Ravi Traders','SYNTHETIC Mehran Supply'])[1+((i-1)%3)];
  dt:=(now() at time zone 'Asia/Karachi')::date-(81-i);
  if i between 25 and 27 then dt:=(now() at time zone 'Asia/Karachi')::date-(27-i); end if;
  if i>27 then dt:=(now() at time zone 'Asia/Karachi')::date; end if;
  itemlist:='[]';
  rate:=case (i-1)%3 when 0 then 100 when 1 then 90 else 110 end;
  if i=28 then rate:=125; end if;
  for j in 1..25 loop
   unit:=case when j<=4 or j between 8 and 10 then 'kg' when j=5 then 'L' else 'piece' end;
   receipt:=case when i=30 and j=1 then 8 else 10 end;
   it:=jsonb_build_object('raw_product_name','SYNTHETIC DEMO '||names[j],'product_id',ids[j],'quantity','10','received_quantity',receipt::text,'unit',unit,'unit_rate',rate::text,'line_total',(rate*10)::text,'calculated_line_total',(rate*10)::text,'normalized_quantity','10','normalized_received',receipt::text,'normalized_rate',rate::text);
   itemlist:=itemlist||jsonb_build_array(it);
  end loop;
  doc:=jsonb_build_object('supplier_name',supplier,'normalized_supplier',lower(supplier),'invoice_number','SYNTHETIC-DEMO-'||i,'invoice_date',dt::text,
   'declared_total',(rate*250+case when i=29 then 100 else 0 end)::text,'subtotal',(rate*250)::text,'calculated_total',(rate*250)::text,'discount','0','tax','0','other_charges','0',
   'items',itemlist,'extraction_warnings','[]'::jsonb,'cost_uncertain',false,'flags','[]'::jsonb);
  if i=28 then doc:=doc||jsonb_build_object('flags',jsonb_build_array(jsonb_build_object('flag_type','PRICE_HIKE','severity','warning','message','SYNTHETIC: price increased from 100 to 125. Review.','details',jsonb_build_object('item_index',0,'previous_rate','100','current_rate','125','percent','25')))); end if;
  if i=29 then doc:=doc||jsonb_build_object('flags',jsonb_build_array(jsonb_build_object('flag_type','BILL_TOTAL_MISMATCH','severity','warning','message','SYNTHETIC: declared total is 100 PKR above calculated lines.','details',jsonb_build_object('difference','100'))),'cost_uncertain',true); end if;
  if i=30 then doc:=doc||jsonb_build_object('flags',jsonb_build_array(jsonb_build_object('flag_type','SHORT_DELIVERY','severity','warning','message','SYNTHETIC: counted 8 of 10 units; no refund assumed.','details',jsonb_build_object('item_index',0,'missing_quantity','2','missing_value','220'))),'cost_uncertain',true); end if;
  b:=public.shop_execute(p_user,shop,'create_bill','demo-bill-'||i,jsonb_build_object('image_hash','synthetic-demo-image-'||i,'document',doc));
  if i<=27 then perform public.shop_execute(p_user,shop,'confirm_bill','demo-confirm-'||i,jsonb_build_object('bill_id',b->>'id','version',1,'document',doc,'acknowledge_financial_warnings',true)); end if;
  stamp:=dt::timestamp at time zone 'Asia/Karachi';
  update public.bills set created_at=stamp,updated_at=stamp,confirmed_at=case when status='confirmed' then stamp end where id=(b->>'id')::uuid and shop_id=shop;
  update public.stock_movements set created_at=stamp where reference_id=(b->>'id')::uuid and shop_id=shop;
  update public.price_history set created_at=stamp where shop_id=shop and bill_item_id in (select id from public.bill_items where shop_id=shop and bill_id=(b->>'id')::uuid);
 end loop;
 for i in 1..200 loop
  pid:=ids[1+((i-1)%25)];
  sale:=public.shop_execute(p_user,shop,'record_sale','demo-sale-'||i,jsonb_build_object('items',jsonb_build_array(jsonb_build_object('product_id',pid,'quantity',(1+(i%3))::text)),'input_source','synthetic_demo'));
  stamp:=((now() at time zone 'Asia/Karachi')::date-(56-((i-1)%54)))::timestamp at time zone 'Asia/Karachi';
  update public.sales set created_at=stamp where transaction_id=(sale->>'transaction_id')::uuid and shop_id=shop;
  update public.stock_movements set created_at=stamp where reference_id=(sale->>'transaction_id')::uuid and shop_id=shop;
 end loop;
 -- Reconstruct the chronological synthetic ledger after backdating within this same
 -- transaction. Each supplier cycle averages 100, so all historical sale costs are 100.
 with ledger as (
  select id,coalesce(sum(quantity_change) over(partition by product_id order by created_at,id rows between unbounded preceding and 1 preceding),0) as previous,
   sum(quantity_change) over(partition by product_id order by created_at,id rows unbounded preceding) as current
  from public.stock_movements where shop_id=shop and product_id=any(ids)
 ) update public.stock_movements m set previous_quantity=l.previous,new_quantity=l.current from ledger l where m.id=l.id;
 for i in 1..5 loop
  perform public.shop_execute(p_user,shop,'update_stock','demo-low-stock-'||i,jsonb_build_object('product_id',ids[i],'mode','set','quantity',(i-1)::text,'reason','SYNTHETIC demo stock-count correction for reorder example'));
 end loop;
 result:=jsonb_build_object('is_demo',true,'shop_id',shop,'products',25,'suppliers',3,'bills',30,'confirmed_bills',27,'draft_bills',3,'sales',200,'note','Synthetic labeled examples. No real trade or deliveries.');
 insert into public.idempotency_keys(shop_id,operation,idempotency_key,request_hash,response_data) values(shop,'synthetic_demo','smartshop-demo-v1','v1',result);
 return result;
end $$;
revoke all on function public.seed_synthetic_demo(uuid) from public,anon,authenticated;
grant execute on function public.seed_synthetic_demo(uuid) to service_role;
commit;
