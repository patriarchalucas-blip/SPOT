-- 045 (21/12/2026): "Só eu vejo" passa a esconder de verdade.
--
-- O problema: em produção seguiam valendo duas regras de leitura antigas,
-- "friends can view spots" e "friends can view trips" (amigo aceito lê TUDO).
-- Regra de leitura no Postgres soma por OU: com elas de pé, a regra da 028
-- ("own or friends can view ...", que esconde a próxima viagem "Só eu vejo"
-- e os Quero ir dela) não escondia nada. A 040 só reescreveu as duas com
-- (select auth.uid()); ninguém nunca as apagou. Conferido no banco em 21/12:
-- 1 viagem privada sem Fui, de 1 pessoa, com 1 Quero ir, estava à vista dos
-- amigos.
--
-- O que muda: só some o que a 028 já tirava. Amigo continua vendo o resto
-- (viagens normais, Fui, viagem privada que já tem Fui — a 028 decidiu que
-- essa vira viagem feita e aparece). O dono continua vendo tudo dele
-- ("spots_select"/"trips_select" e a parte "auth.uid() = user_id" da 028).
-- O servidor usa a service key e não passa por RLS: /l/, /c/ e Hotspots
-- não mudam.
begin;

drop policy if exists "friends can view spots" on public.spots;
drop policy if exists "friends can view trips" on public.trips;

-- Nada novo é criado; reafirma que as funções das regras não são do anônimo
-- (já era assim desde a 028).
revoke all on function public.viagem_privada(uuid) from public, anon;
revoke all on function public.viagem_sem_fui(uuid) from public, anon;
grant execute on function public.viagem_privada(uuid) to authenticated;
grant execute on function public.viagem_sem_fui(uuid) to authenticated;

commit;

-- ─── Conferência: tem que voltar 4 linhas "true" ───────────────────────
select 'regra velha de spots saiu' as item, not exists (select 1 from pg_policies where tablename='spots' and policyname='friends can view spots') as ok
union all
select 'regra velha de trips saiu', not exists (select 1 from pg_policies where tablename='trips' and policyname='friends can view trips')
union all
select 'regra de spots com privada continua', exists (select 1 from pg_policies where tablename='spots' and policyname='own or friends can view spots' and qual like '%viagem_privada%')
union all
select 'regra de trips com privada continua', exists (select 1 from pg_policies where tablename='trips' and policyname='own or friends can view trips' and qual like '%privada%');
