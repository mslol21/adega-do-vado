-- Neon migration 000: Atomic order operations RPC (save_order_atomic).
-- Apply before 001_secure_auth_and_rls.sql and 002_public_checkout.sql.
-- Safe to re-run (CREATE OR REPLACE).
CREATE OR REPLACE FUNCTION public.save_order_atomic(
  p_store_id text, p_order_id uuid, p_action text,
  p_order jsonb DEFAULT '{}'::jsonb, p_expected_updated_at timestamptz DEFAULT null
) RETURNS jsonb LANGUAGE plpgsql SECURITY INVOKER SET search_path = public, pg_temp AS $$
DECLARE
  v_old public.orders%rowtype;
  v_order public.orders%rowtype;
  v_patch jsonb;
  v_old_items jsonb := '[]'::jsonb;
  v_items jsonb;
  v_item jsonb;
  v_delta record;
  v_product public.products%rowtype;
  v_subtotal numeric := 0;
  v_quantity numeric;
  v_price numeric;
  v_total numeric;
  v_stock jsonb := '[]'::jsonb;
BEGIN
  IF p_store_id NOT IN ('adega','tabacaria') OR p_store_id IS NULL
     OR p_order_id IS NULL OR p_action NOT IN ('create','update','status') OR p_action IS NULL THEN
    RAISE EXCEPTION 'Operação de pedido inválida.';
  END IF;

  PERFORM pg_advisory_xact_lock(hashtextextended('order:' || p_store_id, 0));
  SELECT * INTO v_old FROM public.orders WHERE id = p_order_id FOR UPDATE;
  IF FOUND THEN
    IF v_old.store_id <> p_store_id THEN RAISE EXCEPTION 'Pedido não pertence à loja.'; END IF;
    SELECT coalesce(jsonb_agg(to_jsonb(i) ORDER BY i.created_at, i.id), '[]'::jsonb)
      INTO v_old_items FROM public.order_items i WHERE order_id = p_order_id;
    IF p_action = 'create' THEN
      SELECT coalesce(jsonb_agg(jsonb_build_object('id',p.id,'stock_quantity',p.stock_quantity)),'[]'::jsonb)
        INTO v_stock FROM public.products p WHERE p.store_id=p_store_id AND p.id::text IN
          (SELECT value->>'product_id' FROM jsonb_array_elements(v_old_items));
      RETURN jsonb_build_object('order',to_jsonb(v_old) || jsonb_build_object('items',v_old_items),'stock',v_stock);
    END IF;
    IF p_expected_updated_at IS NULL OR v_old.updated_at <> p_expected_updated_at THEN
      RAISE EXCEPTION 'Este pedido foi alterado em outro dispositivo. Atualize a lista antes de tentar novamente.';
    END IF;
  ELSIF p_action <> 'create' THEN
    RAISE EXCEPTION 'Pedido não encontrado.';
  END IF;

  SELECT coalesce(jsonb_object_agg(key,value),'{}'::jsonb) INTO v_patch
  FROM jsonb_each(p_order) WHERE key = ANY(ARRAY[
    'customer_id','customer_name','customer_phone','delivery_cep','delivery_street',
    'delivery_number','delivery_complement','delivery_neighborhood','delivery_city',
    'delivery_state','payment_method','payment_status','amount_received','change_for',
    'delivery_fee','discount','notes','order_type'
  ]);

  IF p_action = 'create' THEN
    v_order := jsonb_populate_record(null::public.orders,
      jsonb_build_object('id',p_order_id,'store_id',p_store_id,'source','INTERNO',
        'status','NOVO','order_type','BALCAO','payment_status','PENDENTE',
        'delivery_fee',0,'discount',0,'created_at',clock_timestamp(),'updated_at',clock_timestamp())
      || v_patch || jsonb_build_object('source',coalesce(p_order->>'source','INTERNO')));
    SELECT coalesce(max(order_number),0)+1 INTO v_order.order_number
      FROM public.orders WHERE store_id = p_store_id;
  ELSE
    v_order := v_old;
    IF p_action = 'update' THEN
      v_order := jsonb_populate_record(v_order, v_patch);
    END IF;
    IF p_order ? 'status' THEN v_order.status := (p_order->>'status')::public.order_status; END IF;
    IF v_old.status = 'CANCELADO' AND v_order.status <> 'CANCELADO' THEN
      RAISE EXCEPTION 'Um pedido cancelado não pode ser reaberto. Crie um novo pedido.';
    END IF;
    v_order.updated_at := clock_timestamp();
  END IF;

  IF v_order.status IS NULL THEN RAISE EXCEPTION 'Status inválido.'; END IF;
  v_items := CASE WHEN p_action='status' THEN v_old_items
    ELSE coalesce(p_order->'items',v_old_items) END;
  IF jsonb_typeof(v_items) <> 'array' OR jsonb_array_length(v_items) = 0 THEN
    RAISE EXCEPTION 'O pedido precisa ter pelo menos um item.';
  END IF;

  FOR v_item IN SELECT value FROM jsonb_array_elements(v_items) LOOP
    v_quantity := (v_item->>'quantity')::numeric;
    v_price := (v_item->>'unit_price')::numeric;
    IF v_quantity IS NULL OR v_quantity <= 0 OR v_quantity > 100000 OR trunc(v_quantity) <> v_quantity
       OR v_price IS NULL OR v_price < 0 OR v_price > 100000000
       OR nullif(trim(v_item->>'product_name'),'') IS NULL THEN
      RAISE EXCEPTION 'Quantidade, preço ou nome de item inválido.';
    END IF;
    v_subtotal := v_subtotal + round(v_quantity * v_price,2);
  END LOOP;

  IF p_action <> 'status' AND (v_order.delivery_fee IS NULL OR v_order.delivery_fee < 0 OR v_order.delivery_fee > 100000000
     OR v_order.discount IS NULL OR v_order.discount < 0 OR v_order.discount > v_subtotal) THEN
    RAISE EXCEPTION 'Frete ou desconto inválido.';
  END IF;
  IF p_action <> 'status' THEN
    v_order.subtotal := v_subtotal;
    v_order.total := round(v_subtotal + v_order.delivery_fee - v_order.discount,2);
  END IF;
  IF p_action <> 'status' AND v_order.change_for IS NOT NULL AND (v_order.change_for < v_order.total OR v_order.change_for > 100000000) THEN
    RAISE EXCEPTION 'O valor para troco deve ser maior ou igual ao total.';
  END IF;
  IF v_order.order_type='DELIVERY' AND (nullif(trim(v_order.delivery_street),'') IS NULL
    OR nullif(trim(v_order.delivery_number),'') IS NULL) AND p_action <> 'status' THEN
    RAISE EXCEPTION 'Informe o endereço e o número para entrega.';
  END IF;

  FOR v_delta IN
    SELECT product_id, sum(qty)::integer AS qty FROM (
      SELECT nullif(value->>'product_id','') AS product_id,
        (value->>'quantity')::integer AS qty FROM jsonb_array_elements(v_old_items)
        WHERE v_old.status <> 'CANCELADO'
      UNION ALL
      SELECT nullif(value->>'product_id',''), -(value->>'quantity')::integer
        FROM jsonb_array_elements(v_items) WHERE v_order.status <> 'CANCELADO'
    ) quantities WHERE product_id IS NOT NULL GROUP BY product_id ORDER BY product_id
  LOOP
    SELECT * INTO v_product FROM public.products WHERE id::text=v_delta.product_id
      AND store_id=p_store_id FOR UPDATE;
    IF NOT FOUND THEN
      IF v_delta.qty < 0 THEN RAISE EXCEPTION 'Produto não encontrado nesta loja.'; END IF;
      CONTINUE;
    END IF;
    IF v_delta.qty < 0 AND v_product.is_active = false THEN RAISE EXCEPTION 'Produto indisponível: %',v_product.name; END IF;
    IF v_product.stock_quantity IS NOT NULL THEN
      IF v_product.stock_quantity + v_delta.qty < 0 THEN
        RAISE EXCEPTION 'Estoque insuficiente: %',v_product.name;
      END IF;
      UPDATE public.products SET stock_quantity=stock_quantity+v_delta.qty WHERE id=v_product.id
        RETURNING * INTO v_product;
      v_stock := v_stock || jsonb_build_array(jsonb_build_object('id',v_product.id,'stock_quantity',v_product.stock_quantity));
    END IF;
  END LOOP;

  IF p_action='create' THEN
    INSERT INTO public.orders SELECT (v_order).*;
  ELSE
    IF v_old.status IS DISTINCT FROM v_order.status THEN
      CASE v_order.status
        WHEN 'RECEBIDO' THEN v_order.received_at := clock_timestamp();
        WHEN 'EM_PREPARACAO' THEN v_order.preparing_at := clock_timestamp();
        WHEN 'EM_SEPARACAO' THEN v_order.separating_at := clock_timestamp();
        WHEN 'PRONTO' THEN v_order.ready_at := clock_timestamp();
        WHEN 'EM_ENTREGA' THEN v_order.delivery_started_at := clock_timestamp();
        WHEN 'CONCLUIDO' THEN v_order.completed_at := clock_timestamp();
        WHEN 'CANCELADO' THEN
          v_order.cancelled_at := clock_timestamp(); v_order.cancel_reason := p_order->>'cancel_reason';
        ELSE NULL;
      END CASE;
    END IF;
    UPDATE public.orders SET
      customer_id=v_order.customer_id,customer_name=v_order.customer_name,customer_phone=v_order.customer_phone,
      delivery_cep=v_order.delivery_cep,delivery_street=v_order.delivery_street,delivery_number=v_order.delivery_number,
      delivery_complement=v_order.delivery_complement,delivery_neighborhood=v_order.delivery_neighborhood,
      delivery_city=v_order.delivery_city,delivery_state=v_order.delivery_state,change_for=v_order.change_for,
      payment_method=v_order.payment_method,payment_status=v_order.payment_status,amount_received=v_order.amount_received,
      subtotal=v_order.subtotal,delivery_fee=v_order.delivery_fee,discount=v_order.discount,total=v_order.total,
      notes=v_order.notes,order_type=v_order.order_type,status=v_order.status,updated_at=v_order.updated_at,
      received_at=v_order.received_at,preparing_at=v_order.preparing_at,separating_at=v_order.separating_at,
      ready_at=v_order.ready_at,delivery_started_at=v_order.delivery_started_at,completed_at=v_order.completed_at,
      cancelled_at=v_order.cancelled_at,cancel_reason=v_order.cancel_reason
    WHERE id=p_order_id;
  END IF;

  IF p_action='create' OR (p_action='update' AND p_order ? 'items') THEN
    DELETE FROM public.order_items WHERE order_id=p_order_id;
    FOR v_item IN SELECT value FROM jsonb_array_elements(v_items) LOOP
      v_total := round((v_item->>'quantity')::numeric * (v_item->>'unit_price')::numeric,2);
      INSERT INTO public.order_items(order_id,product_id,product_name,quantity,unit_price,total_price,notes,options,status)
        VALUES(p_order_id,nullif(v_item->>'product_id',''),v_item->>'product_name',
          (v_item->>'quantity')::integer,(v_item->>'unit_price')::numeric,v_total,v_item->>'notes',v_item->'options',v_item->>'status');
    END LOOP;
  END IF;

  IF p_action='create' OR v_old.status IS DISTINCT FROM v_order.status THEN
    INSERT INTO public.order_status_history(order_id,store_id,from_status,to_status,notes)
      VALUES(p_order_id,p_store_id,v_old.status,v_order.status,p_order->>'cancel_reason');
  END IF;

  SELECT coalesce(jsonb_agg(to_jsonb(i) ORDER BY i.created_at,i.id),'[]'::jsonb)
    INTO v_items FROM public.order_items i WHERE order_id=p_order_id;
  RETURN jsonb_build_object('order',to_jsonb(v_order)||jsonb_build_object('items',v_items),'stock',v_stock);
END;
$$;

REVOKE ALL ON FUNCTION public.save_order_atomic(text,uuid,text,jsonb,timestamptz) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.save_order_atomic(text,uuid,text,jsonb,timestamptz) TO authenticated;
