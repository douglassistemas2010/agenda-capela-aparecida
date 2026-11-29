-- 010 — Terceiro tipo de pagamento: "Contribuição" (29/11/2026).
-- Pedido do Douglas: o fiel paga Dízimo, Oferta ou Contribuição, sempre por Pix,
-- e consulta o histórico dos três. Aviso de recebimento de Contribuição usa o
-- assunto recebimento_oferta (mesma mensagem de agradecimento).
begin;

alter table public.contributions drop constraint if exists contributions_kind_check;
alter table public.contributions add constraint contributions_kind_check
  check (kind in ('Dízimo','Oferta','Contribuição'));

create or replace function public.queue_notification(p_category text,p_title text,p_body text,p_audience text,p_recipient uuid,p_contribution uuid,p_scheduled_at timestamptz,p_request_id uuid) returns uuid
language plpgsql security definer set search_path=public as $$
declare result uuid; target uuid; item contributions%rowtype; person_name text;
begin
 if not public.notification_allowed(p_category) then raise exception 'Seu perfil não pode enviar este assunto';end if;
 select id into result from notification_campaigns where request_id=p_request_id and created_by=auth.uid();
 if result is not null then return result;end if;
 if not exists(select 1 from notification_controls where category=p_category and enabled) then raise exception 'Assunto pausado pelo Administrador';end if;
 if p_scheduled_at is not null and (p_scheduled_at<=now() or p_scheduled_at>now()+interval '366 days') then raise exception 'Agende para um horário futuro, em até um ano';end if;
 if p_category in ('recebimento_dizimo','recebimento_oferta') then
   select * into item from contributions where id=p_contribution and status='Confirmado';
   if not found then raise exception 'Selecione um pagamento confirmado';end if;
   if (p_category='recebimento_dizimo' and item.kind<>'Dízimo') or (p_category='recebimento_oferta' and item.kind not in ('Oferta','Contribuição')) then raise exception 'O assunto não corresponde ao pagamento';end if;
   if item.parishioner_id is null then target:=item.user_id;else select linked_user_id into target from parishioners where id=item.parishioner_id;end if;
   if target is null then raise exception 'Vincule o dizimista à conta correta em Notificações > Controle geral';end if;
   p_title:=case when p_category='recebimento_dizimo' then 'Sua contribuição foi conferida' when item.kind='Contribuição' then 'Sua contribuição foi conferida' else 'Sua oferta foi conferida' end;
   p_body:=case when p_category='recebimento_dizimo' then 'Agradecemos seu dízimo. Acesse o app para consultar a confirmação e os detalhes.' when item.kind='Contribuição' then 'Agradecemos sua contribuição. Acesse o app para consultar a confirmação e os detalhes.' else 'Agradecemos sua oferta. Acesse o app para consultar a confirmação e os detalhes.' end;
   p_audience:='pessoa';
 else
   p_contribution:=null;
   if p_category='aniversario' then p_audience:='pessoa';end if;
   if p_audience='pessoa' then target:=p_recipient;else target:=null;end if;
 end if;
 if p_audience='pessoa' and not exists(select 1 from profiles where id=target and approved) then raise exception 'Escolha uma conta aprovada como destinatário';end if;
 select name into person_name from profiles where id=auth.uid();
 insert into notification_campaigns(request_id,category,title,body,audience,recipient_id,contribution_id,scheduled_at,created_by,creator_name)
 values(p_request_id,p_category,trim(p_title),trim(p_body),p_audience,target,p_contribution,coalesce(p_scheduled_at,now()),auth.uid(),person_name) returning id into result;
 return result;
end $$;

commit;
