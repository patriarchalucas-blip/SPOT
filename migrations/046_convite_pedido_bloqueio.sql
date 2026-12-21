-- 046 (21/12/2026): quatro pontas da varredura dos pontos "nebulosos".
--
-- 1. CONVITE COM VALIDADE. Era um código por pessoa, eterno: repassado num
--    grupo, qualquer um que abrisse virava amigo. Agora cada código vale 14
--    dias (`expira_em`); o app cria um novo quando o ativo está perto de
--    vencer. Os 8 códigos que existem ganham 14 dias a partir de hoje, pra
--    não matar convite que acabou de ser mandado. Quem abre também passa a
--    confirmar no app ("Adicionar como amigo?") — isso é no index.html.
-- 2. PEDIDO DE AMIZADE NÃO REVELA ONDE A PESSOA MORA. pending_request_profiles
--    devolvia a cidade nos dois sentidos: quem mandava um pedido a um
--    desconhecido descobria a cidade dele, que a 036 esconde da busca. Agora
--    a cidade só vem de quem ME pediu (eu decido aceitar vendo de onde é).
-- 3. FIM DA AMIZADE TIRA DAS LISTAS EM COMUM. Desfazer amizade ou bloquear
--    deixava a pessoa nas suas listas compartilhadas (e você nas dela),
--    vendo tudo que entrava depois. Gatilho em follows: amizade apagada tira
--    cada um das listas do outro. Os spots que ela já pôs ficam (igual ao
--    "Sair da lista").
-- 4. BLOQUEIO APAGA OS COMENTÁRIOS DE QUEM FOI BLOQUEADO NOS MEUS SPOTS. Antes
--    eles sumiam só pra quem bloqueou; os outros amigos continuavam lendo, e
--    o dono não via mais pra apagar.
begin;

-- ─── 1. convite com validade ────────────────────────────────────────────
alter table public.invites add column if not exists expira_em timestamptz;
update public.invites set expira_em = now() + interval '14 days' where expira_em is null;
alter table public.invites alter column expira_em set default now() + interval '14 days';
alter table public.invites alter column expira_em set not null;

create or replace function public.invite_owner(invite_code text)
 returns table(display_name text, username text)
 language sql security definer set search_path to 'public'
as $function$
  select p.display_name, p.username
  from invites i
  join profiles p on p.id = i.user_id
  where i.code = invite_code and i.revoked = false and i.expira_em > now()
  limit 1;
$function$;

create or replace function public.invite_preview(invite_code text)
 returns table(display_name text, username text, avatar_url text, lugares integer, cidades integer, fotos text[])
 language sql security definer set search_path to 'public'
as $function$
  with dono as (
    select i.user_id as id
      from invites i
     where i.code = invite_code and i.revoked = false and i.expira_em > now()
     limit 1
  )
  select
    p.display_name,
    p.username,
    p.avatar_url,
    (select count(*)::integer from spots s
      where s.user_id = d.id and s.status = 'been'),
    (select count(distinct s.city)::integer from spots s
      where s.user_id = d.id and s.status = 'been'
        and s.city is not null and s.city <> ''),
    (select coalesce(array_agg(f.photo_url), '{}')
       from (
         select s.photo_url
           from spots s
          where s.user_id = d.id and s.status = 'been'
            and s.photo_url is not null and s.photo_url <> ''
          order by s.my_rating desc nulls last, s.created_at desc
          limit 3
       ) f)
  from dono d
  join profiles p on p.id = d.id;
$function$;

create or replace function public.redeem_invite(invite_code text)
 returns text
 language plpgsql security definer set search_path to 'public'
as $function$
declare
  dono uuid;
  eu uuid := auth.uid();
begin
  if eu is null then return 'sem_sessao'; end if;

  select user_id into dono from invites
   where code = invite_code and revoked = false and expira_em > now();

  if dono is null then return 'invalido'; end if;
  if dono = eu then return 'proprio_convite'; end if;

  -- bloqueio em qualquer direção: responde igual a código ruim, de propósito
  -- (ninguém descobre que foi bloqueado)
  if exists (
    select 1 from bloqueios
     where (bloqueador_id = dono and bloqueado_id = eu)
        or (bloqueador_id = eu and bloqueado_id = dono)
  ) then
    return 'invalido';
  end if;

  if exists (
    select 1 from follows
     where status = 'accepted'
       and ((follower_id = eu and following_id = dono)
         or (following_id = eu and follower_id = dono))
  ) then
    return 'ja_amigos';
  end if;

  update follows set status = 'accepted'
   where (follower_id = eu and following_id = dono)
      or (following_id = eu and follower_id = dono);

  if not found then
    insert into follows (follower_id, following_id, status)
    values (eu, dono, 'accepted');
  end if;

  return 'ok';
end;
$function$;

-- ─── 2. pedido não revela a cidade de quem recebe ────────────────────────
create or replace function public.pending_request_profiles()
 returns table(id uuid, display_name text, username text, avatar_url text, home_city text, spots integer)
 language sql stable security definer set search_path to 'public'
as $function$
  select p.id, p.display_name, p.username, p.avatar_url,
         case when exists (
           select 1 from public.follows f
            where f.status = 'pending' and f.following_id = auth.uid() and f.follower_id = p.id
         ) then p.home_city end,
         (select count(*)::int from public.spots s
           where s.user_id = p.id and s.status = 'been'
             and not public.viagem_privada(s.trip_id))
  from public.profiles p
  where exists (
    select 1 from public.follows f
    where f.status = 'pending'
      and ((f.follower_id = auth.uid()  and f.following_id = p.id)
        or (f.following_id = auth.uid() and f.follower_id  = p.id))
  );
$function$;

-- ─── 3. fim da amizade tira das listas em comum ──────────────────────────
create or replace function public.amizade_desfeita_sai_das_listas()
 returns trigger
 language plpgsql security definer set search_path to 'public'
as $function$
begin
  if old.status = 'accepted' then
    delete from public.lista_membros m
     using public.listas l
     where l.id = m.lista_id and m.papel = 'membro'
       and ((l.dono_id = old.follower_id  and m.user_id = old.following_id)
         or (l.dono_id = old.following_id and m.user_id = old.follower_id));
  end if;
  return old;
end;
$function$;

drop trigger if exists amizade_desfeita_sai_das_listas on public.follows;
create trigger amizade_desfeita_sai_das_listas
  after delete on public.follows
  for each row execute function public.amizade_desfeita_sai_das_listas();

-- ─── 4. bloqueio apaga os comentários do bloqueado nos meus spots ────────
create or replace function public.bloqueio_desfaz_vinculo()
 returns trigger
 language plpgsql security definer set search_path to 'public'
as $function$
begin
  delete from public.follows
   where (follower_id = new.bloqueador_id and following_id = new.bloqueado_id)
      or (follower_id = new.bloqueado_id  and following_id = new.bloqueador_id);
  delete from public.spot_comments c
   using public.spots s
   where s.id = c.spot_id and s.user_id = new.bloqueador_id and c.user_id = new.bloqueado_id;
  return new;
end;
$function$;

-- Funções de gatilho não são chamadas por ninguém de fora.
revoke all on function public.amizade_desfeita_sai_das_listas() from public, anon, authenticated;
revoke all on function public.bloqueio_desfaz_vinculo() from public, anon, authenticated;
-- As de convite: o anônimo precisa ver o convite (a página /c/ abre sem conta),
-- só a conta resgata. Mesmo acesso de antes, escrito aqui de novo.
revoke all on function public.redeem_invite(text) from public, anon;
grant execute on function public.redeem_invite(text) to authenticated;
revoke all on function public.pending_request_profiles() from public, anon;
grant execute on function public.pending_request_profiles() to authenticated;

commit;

-- ─── Conferência: tem que voltar 6 linhas "true" ───────────────────────
select 'convite tem validade' as item, exists (select 1 from information_schema.columns where table_name='invites' and column_name='expira_em') as ok
union all
select 'nenhum convite sem validade', not exists (select 1 from public.invites where expira_em is null)
union all
select 'resgate olha a validade', exists (select 1 from pg_proc where proname='redeem_invite' and prosrc like '%expira_em%')
union all
select 'pedido esconde a cidade de quem recebe', exists (select 1 from pg_proc where proname='pending_request_profiles' and prosrc like '%case when exists%')
union all
select 'gatilho das listas no follows', exists (select 1 from pg_trigger where tgname='amizade_desfeita_sai_das_listas')
union all
select 'bloqueio apaga comentário', exists (select 1 from pg_proc where proname='bloqueio_desfaz_vinculo' and prosrc like '%spot_comments%');
