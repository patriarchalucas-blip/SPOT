-- 047 · Listas: o nome de quem divide a lista comigo, e o roteiro sem meio-termo
-- (estresse da aba Listas, 24–28/12/2026)
--
-- 1. PERFIS DA LISTA. A tabela profiles só abre pra amigo aceito (008). Numa
--    lista com três pessoas em que duas não são amigas entre si (as duas são
--    amigas da dona), uma via a outra como "Alguém" e um rosto com a letra
--    "A": "Alguém pôs", cinco rostos "A", "Alguém pôs 1 spot em Lisboa" na
--    Atividade. perfis_da_lista devolve SÓ nome, @ e foto de quem está (ou pôs
--    spot) numa lista em que EU estou. Nada além do que a lista já mostra.
--    Quem me bloqueou, ou quem eu bloqueei, não vem.
--
-- 2. ROTEIRO. O check da 039 deixava passar dia sem turno (e turno sem dia):
--    com nulo a comparação dá NULL e o check aceita. Uma linha assim fica
--    invisível no roteiro. O app nunca grava isso; agora o banco também recusa.
--
-- Como rodar: uma transação só. No fim, a consulta devolve tudo "true".

begin;

-- ─── 1. perfis da lista ──────────────────────────────────────────────────────
create or replace function public.perfis_da_lista(listas uuid[])
returns table (id uuid, display_name text, username text, avatar_url text)
language sql security definer set search_path = public stable
as $$
  select p.id, p.display_name, p.username, p.avatar_url
  from public.profiles p
  where p.id <> auth.uid()
    and not public.ha_bloqueio(auth.uid(), p.id)
    and p.id in (
      select m.user_id from public.lista_membros m
       where m.lista_id = any(listas) and public.sou_da_lista(m.lista_id)
      union
      select x.posto_por from public.lista_spots x
       where x.lista_id = any(listas) and public.sou_da_lista(x.lista_id)
    );
$$;
revoke all on function public.perfis_da_lista(uuid[]) from public, anon;
grant execute on function public.perfis_da_lista(uuid[]) to authenticated;

-- ─── 2. roteiro: dia e turno andam juntos ────────────────────────────────────
update public.lista_spots set dia = null, turno = null
 where (dia is null) <> (turno is null);

alter table public.lista_spots drop constraint if exists lista_spots_roteiro_ok;
alter table public.lista_spots add constraint lista_spots_roteiro_ok
  check ((dia is null and turno is null)
      or (dia is not null and turno is not null and dia between 1 and 30 and turno between 0 and 3));

-- ─── conferência ─────────────────────────────────────────────────────────────
select
  not has_function_privilege('anon', 'public.perfis_da_lista(uuid[])', 'execute')        as anon_barrado,
  has_function_privilege('authenticated', 'public.perfis_da_lista(uuid[])', 'execute')   as logado_ok,
  (select prosecdef from pg_proc where proname = 'perfis_da_lista')                       as definer_ok,
  (select count(*) = 0 from public.lista_spots where (dia is null) <> (turno is null))    as roteiro_limpo,
  exists (select 1 from pg_constraint where conname = 'lista_spots_roteiro_ok')           as check_ok;

commit;
