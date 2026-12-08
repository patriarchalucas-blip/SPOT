-- 042: as conversas do SpotAI ficam guardadas na conta.
--
-- Pedido do Lucas (08/12/2026): "perco a conversa se fecho, não tem histórico
-- algum. seria bom armazenar conversas". Uma linha por conversa; `turnos` é a
-- lista de perguntas com a resposta de cada uma (o que /api/busca-ia devolveu:
-- etiquetas, categoria e até 15 lugares do Google). Só o dono lê e escreve.
--
-- Apagar a conta leva as conversas junto: `delete_my_account` termina apagando
-- auth.users, e a chave estrangeira é ON DELETE CASCADE.
--
-- O app funciona sem esta tabela (só fica sem histórico), então a ordem é:
-- rodar isto ANTES de publicar o site que usa.

create table if not exists public.spotai_conversas (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  titulo text not null default '',
  turnos jsonb not null default '[]'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint spotai_conversas_titulo_curto check (char_length(titulo) <= 120),
  constraint spotai_conversas_turnos_lista check (jsonb_typeof(turnos) = 'array' and jsonb_array_length(turnos) <= 20),
  constraint spotai_conversas_tamanho check (pg_column_size(turnos) <= 400000)
);

create index if not exists spotai_conversas_do_dono on public.spotai_conversas (user_id, updated_at desc);

alter table public.spotai_conversas enable row level security;

-- (select auth.uid()): calculado uma vez por consulta, como na 040.
drop policy if exists spotai_conversas_ver on public.spotai_conversas;
create policy spotai_conversas_ver on public.spotai_conversas for select to authenticated
  using (user_id = (select auth.uid()));
drop policy if exists spotai_conversas_por on public.spotai_conversas;
create policy spotai_conversas_por on public.spotai_conversas for insert to authenticated
  with check (user_id = (select auth.uid()));
drop policy if exists spotai_conversas_mudar on public.spotai_conversas;
create policy spotai_conversas_mudar on public.spotai_conversas for update to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
drop policy if exists spotai_conversas_tirar on public.spotai_conversas;
create policy spotai_conversas_tirar on public.spotai_conversas for delete to authenticated
  using (user_id = (select auth.uid()));

-- O padrão deste projeto abre tabela nova pra anon (ver "Banco em São Paulo"):
-- fecha explicitamente e dá só o que a conta logada precisa.
revoke all on public.spotai_conversas from anon, public;
revoke all on public.spotai_conversas from authenticated;
grant select, insert, update, delete on public.spotai_conversas to authenticated;

-- A data da última mexida é do banco, não do aparelho; o dono e a criação não mudam.
create or replace function public.spotai_conversas_antes()
 returns trigger language plpgsql set search_path to 'public' as $$
begin
  if tg_op = 'UPDATE' then
    new.user_id := old.user_id;
    new.created_at := old.created_at;
  end if;
  new.updated_at := now();
  return new;
end;$$;
drop trigger if exists spotai_conversas_antes on public.spotai_conversas;
create trigger spotai_conversas_antes before insert or update on public.spotai_conversas
  for each row execute function public.spotai_conversas_antes();

-- No máximo 50 conversas por pessoa: entrou uma nova, as mais antigas além das
-- 50 saem. Security definer porque apaga linhas do próprio dono por baixo do RLS.
create or replace function public.spotai_conversas_teto()
 returns trigger language plpgsql security definer set search_path to 'public' as $$
begin
  delete from spotai_conversas c
   where c.user_id = new.user_id
     and c.id not in (select id from spotai_conversas where user_id = new.user_id order by updated_at desc, id limit 50);
  return null;
end;$$;
drop trigger if exists spotai_conversas_teto on public.spotai_conversas;
create trigger spotai_conversas_teto after insert on public.spotai_conversas
  for each row execute function public.spotai_conversas_teto();

-- Funções de gatilho não são pra ninguém chamar (os DOIS revokes: ver a 026).
revoke all on function public.spotai_conversas_antes() from public, anon, authenticated;
revoke all on function public.spotai_conversas_teto() from public, anon, authenticated;

-- CONFERÊNCIA (tem que dar tudo true):
select
  (select relrowsecurity from pg_class where oid = 'public.spotai_conversas'::regclass) as rls_ligado,
  (select count(*) = 4 from pg_policies where schemaname = 'public' and tablename = 'spotai_conversas') as quatro_politicas,
  not has_table_privilege('anon', 'public.spotai_conversas', 'select') as anon_nao_le,
  has_table_privilege('authenticated', 'public.spotai_conversas', 'select,insert,update,delete') as logado_usa,
  not has_function_privilege('anon', 'public.spotai_conversas_teto()', 'execute') as anon_nao_chama_gatilho;
