-- 044 (18/12/2026): mais de um moderador. O Lucas liberou o Jezler pra mexer
-- nos Hotspots (página de aprovar). Quem é moderador entra; o aviso no celular
-- (denúncia, cota, "lista pronta") continua indo só pra quem tem recebe_avisos.
-- Sem esta coluna, com dois moderadores, a busca "o primeiro da tabela" podia
-- mandar o aviso do Lucas pro celular do Jezler.
begin;

alter table public.moderadores add column if not exists recebe_avisos boolean not null default false;

update public.moderadores set recebe_avisos = true
where user_id in (select id from auth.users where lower(email) = 'patriarchalucas@gmail.com');

-- O Jezler: pela conta dele no app (troque o e-mail se ele entra com outro).
insert into public.moderadores (user_id, recebe_avisos)
select id, false from auth.users where lower(email) = lower('EMAIL_DO_JEZLER')
on conflict (user_id) do nothing;

-- A tabela continua só do servidor (027): sem política, nada pro app.
revoke all on public.moderadores from anon, authenticated, public;

commit;
