-- 048 (28/12/2026): o "Não recomendo" deixa de existir.
--
-- Decisão do Lucas: um spot é Quero ir ou Fui, e o que a pessoa achou é a nota
-- que ela deu. O status 'skip' some do app; aqui some do banco.
--
-- 1. Os spots em 'skip' viram 'been'. Eram 7, de 3 pessoas (contado em 28/12);
--    nota e texto ficam como estão.
-- 2. O banco passa a recusar qualquer status fora de want/been. Nulo passa
--    (a coluna aceita nulo, e o app lê nulo como Fui).
--
-- CUIDADO COM O GATILHO spots_fui_em (032): toda troca de status pra 'been'
-- grava fui_em = agora. Solto, ele carimbaria hoje nesses 7 spots de set/out,
-- e eles subiriam pro topo da Atividade dos amigos como visita nova. Por isso
-- o gatilho fica desligado SÓ durante a troca, dentro da transação (se algo
-- falhar, volta ligado junto com o resto). Eles seguem sem fui_em, e a
-- Atividade cai no created_at, que é a data antiga.
--
-- Nenhuma regra de acesso (RLS), função ou visão cita 'skip' (conferido no
-- pg_policies, pg_proc e pg_views em 28/12). Não cria objeto: sem GRANT/REVOKE.
--
-- RODAR ANTES de subir o site sem o botão: o app novo não conhece 'skip'.
-- Pode rodar de novo sem estrago.

begin;

alter table public.spots disable trigger spots_fui_em;
update public.spots set status = 'been' where status = 'skip';
alter table public.spots enable trigger spots_fui_em;

alter table public.spots drop constraint if exists spots_status_valido;
alter table public.spots
  add constraint spots_status_valido check (status in ('want', 'been'));

commit;

-- Conferência (tem que dar 0, true e 'O'):
--   select count(*) from public.spots where status not in ('want','been');
--   select exists (select 1 from pg_constraint where conname = 'spots_status_valido');
--   select tgenabled from pg_trigger where tgname = 'spots_fui_em';
