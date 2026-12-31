-- 049 (30/12/2026): pratos indicados no spot ("Peça")
--
-- Ideia do Jezler, desenho escolhido pelo Lucas em 30/12 (prancha
-- claude.ai/artifact/5NudnaQw3Y9U2euBazk7UG, Opção 1 com sugestão): na ficha
-- de um spot de Gastronomia com Fui, a pessoa indica até 3 pratos. É opcional.
--
-- 1. COLUNA spots.pratos (lista de texto). O banco recusa mais de 3, prato
--    vazio, com mais de 40 letras, com espaço sobrando nas pontas ou com
--    caractere de controle (quebra de linha). Nulo e lista vazia passam: é o
--    "não indiquei nada". Nenhuma regra de acesso nova: a coluna segue as
--    regras da linha (o dono grava pelo "update" que já existe; amigo lê pela
--    028/045, que já esconde o Quero ir de viagem "Só eu vejo").
--
-- 2. FUNÇÃO pratos_do_lugar(lugar, cidade): os pratos que já foram indicados
--    naquele lugar, pra sugerir enquanto a pessoa digita e todo mundo acabar
--    escrevendo igual. Devolve SÓ o nome do prato e quantas pessoas indicaram;
--    nunca quem. Regras:
--    - "mesmo lugar" é a regra que a ficha já usa pros amigos (mesmoLugar no
--      site): mesmo nome e mesma cidade, sem acento e sem caixa. Spot sem
--      cidade casa só pelo nome.
--    - "mesmo prato": sem acento, sem caixa e sem pontuação ("Tiramisù",
--      "tiramisu" e "TIRAMISU!" são um só). A grafia devolvida é a mais usada;
--      no empate, a que não é toda maiúscula nem toda minúscula, e a mais curta.
--    - só conta spot de Gastronomia com Fui;
--    - só sai prato indicado por 2 PESSOAS OU MAIS. O que uma pessoa sozinha
--      escreveu não chega a quem não é amigo dela (os amigos já leem pela
--      regra da linha). É o mesmo critério dos Hotspots (2+ vozes);
--    - quem me bloqueou, ou quem eu bloqueei, não conta;
--    - no máximo 12 pratos por lugar.
--
-- O unaccent já está ligado desde a 018. Como rodar: uma transação só. No
-- fim, a consulta devolve tudo "true". Pode rodar de novo sem estrago.
--
-- RODAR ANTES de subir o site com o campo: a ficha dos amigos pede a coluna
-- pelo nome, e pedir coluna que não existe derruba a busca inteira.

begin;

-- ─── 1. a coluna ─────────────────────────────────────────────────────────────
alter table public.spots add column if not exists pratos text[];

alter table public.spots drop constraint if exists spots_pratos_validos;
alter table public.spots add constraint spots_pratos_validos check (
  pratos is null or (
    coalesce(array_ndims(pratos), 1) = 1
    and array_position(pratos, null) is null
    and array_position(pratos, '') is null
    -- nenhum caractere de controle em prato nenhum (aí a quebra de linha
    -- abaixo só pode ser a que separa um prato do outro)
    and array_to_string(pratos, '') !~ '[[:cntrl:]]'
    -- um prato por linha: de 1 a 40 letras, sem espaço nas pontas, até 3 linhas
    and array_to_string(pratos, chr(10)) ~
      '^([^[:cntrl:][:space:]]([^[:cntrl:]]{0,38}[^[:cntrl:][:space:]])?(\n[^[:cntrl:][:space:]]([^[:cntrl:]]{0,38}[^[:cntrl:][:space:]])?){0,2})?$'
  )
);

-- ─── 2. os pratos já indicados num lugar ─────────────────────────────────────
create or replace function public.pratos_do_lugar(lugar text, cidade text default '')
returns table (prato text, pessoas integer)
language sql security definer set search_path = public, extensions stable
as $$
  with pedido as (
    select lower(unaccent(btrim(coalesce(lugar, ''))))  as l,
           lower(unaccent(btrim(coalesce(cidade, '')))) as c
  ),
  ditos as (
    select s.user_id,
           p as escrito,
           btrim(regexp_replace(lower(unaccent(p)), '[[:punct:][:space:]]+', ' ', 'g')) as igual
    from public.spots s
    cross join pedido k
    cross join lateral unnest(s.pratos) as p
    where auth.uid() is not null
      and k.l <> ''
      and s.pratos is not null
      and s.category = 'food'
      and s.status = 'been'
      and lower(unaccent(btrim(coalesce(s.name, '')))) = k.l
      and (k.c = '' or btrim(coalesce(s.city, '')) = '' or lower(unaccent(btrim(s.city))) = k.c)
      and not public.ha_bloqueio(auth.uid(), s.user_id)
  ),
  somados as (
    select d.igual, count(distinct d.user_id)::integer as pessoas
    from ditos d
    where d.igual <> ''
    group by d.igual
    having count(distinct d.user_id) >= 2
  ),
  grafias as (
    select d.igual, d.escrito, count(distinct d.user_id) as n
    from ditos d
    group by d.igual, d.escrito
  ),
  -- a grafia mais usada; no empate, a que não é toda maiúscula nem toda
  -- minúscula, depois a mais curta ("Tiramisù" antes de "TIRAMISÙ!")
  melhor as (
    select distinct on (g.igual) g.igual, g.escrito
    from grafias g
    order by g.igual, g.n desc, (g.escrito = upper(g.escrito)), (g.escrito = lower(g.escrito)),
             char_length(g.escrito), g.escrito
  )
  select m.escrito::text as prato, s.pessoas
  from somados s join melhor m on m.igual = s.igual
  order by s.pessoas desc, m.escrito
  limit 12;
$$;
revoke all on function public.pratos_do_lugar(text, text) from public, anon;
grant execute on function public.pratos_do_lugar(text, text) to authenticated;

-- ─── conferência ──────────────────────────────────────────────────────────
select
  exists (select 1 from information_schema.columns
           where table_schema = 'public' and table_name = 'spots' and column_name = 'pratos'
             and data_type = 'ARRAY' and udt_name = '_text')                                        as coluna_ok,
  exists (select 1 from pg_constraint where conname = 'spots_pratos_validos')                      as check_ok,
  not has_function_privilege('anon', 'public.pratos_do_lugar(text, text)', 'execute')              as anon_barrado,
  has_function_privilege('authenticated', 'public.pratos_do_lugar(text, text)', 'execute')         as logado_ok,
  (select prosecdef from pg_proc where proname = 'pratos_do_lugar')                                 as definer_ok,
  exists (select 1 from pg_policies where schemaname = 'public' and tablename = 'spots' and cmd = 'UPDATE') as dono_grava;

commit;
