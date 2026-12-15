-- 043: a base de indicações, o que o SpotAI novo consulta antes do Google.
--
-- Combinado com o Lucas (14/12/2026): o robô dos Hotspots já lê toda semana os
-- curadores (YouTube, TikTok, guias) e acha cada lugar no Google, mas só a lista
-- da semana saía dali; o resto ficava espalhado no KV. Esta tabela guarda TODO
-- lugar indicado, com quantas vozes diferentes o citaram e quando, pra o SpotAI
-- ordenar pela indicação e não pela nota do Google.
--
-- QUEM INDICOU NÃO ENTRA AQUI. Citar curador pelo nome precisaria da
-- autorização de cada um (o Lucas: "inviável"); a tabela tem só a contagem.
--
-- SÓ O SERVIDOR LÊ E ESCREVE (functions/api/hotspots.js grava; o SpotAI lê),
-- com a service key, que passa por cima do RLS. Por isso o RLS fica ligado e
-- SEM política nenhuma, de propósito: nem a conta logada nem o anônimo tocam
-- na tabela pela REST. Não é a política que faltou da 008; é a porta fechada.
--
-- O robô funciona sem esta tabela (só não grava), então a ordem é livre.

create table if not exists public.indicacoes (
  place_id text primary key,
  cidade text not null,
  nome text not null,
  endereco text not null default '',
  bairro text not null default '',
  lat double precision,
  lng double precision,
  categoria text,
  tipo text not null default '',
  foto_ref text,
  maps_url text not null default '',
  vozes integer not null,
  primeira date,
  ultima date,
  atualizado_em timestamptz not null default now(),
  constraint indicacoes_id_curto check (char_length(place_id) between 1 and 300),
  constraint indicacoes_textos_curtos check (char_length(cidade) <= 60 and char_length(nome) <= 200
    and char_length(endereco) <= 300 and char_length(bairro) <= 100 and char_length(tipo) <= 80
    and char_length(maps_url) <= 500 and char_length(coalesce(foto_ref, '')) <= 600),
  constraint indicacoes_categoria check (categoria is null or categoria in ('food', 'hotel', 'experience')),
  constraint indicacoes_vozes check (vozes >= 1)
);

-- O SpotAI pergunta "o que foi indicado nesta cidade, do mais recente pro mais antigo".
create index if not exists indicacoes_por_cidade on public.indicacoes (cidade, ultima desc);

alter table public.indicacoes enable row level security;

-- O padrão deste projeto abre tabela nova pra anon (ver "Banco em São Paulo"):
-- aqui fecha pra todo mundo que não é o servidor.
revoke all on public.indicacoes from anon, public;
revoke all on public.indicacoes from authenticated;

-- CONFERÊNCIA (tem que dar tudo true):
select
  (select relrowsecurity from pg_class where oid = 'public.indicacoes'::regclass) as rls_ligado,
  (select count(*) = 0 from pg_policies where schemaname = 'public' and tablename = 'indicacoes') as nenhuma_politica,
  not has_table_privilege('anon', 'public.indicacoes', 'select') as anon_nao_le,
  not has_table_privilege('authenticated', 'public.indicacoes', 'select') as logado_nao_le,
  not has_table_privilege('authenticated', 'public.indicacoes', 'insert') as logado_nao_grava;
