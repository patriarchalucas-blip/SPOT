-- 041: apagar a conta NÃO apaga as denúncias contra a pessoa.
--
-- Pendência da auditoria de 09/10. delete_my_account apagava as denúncias em
-- que a pessoa era o DONO do que foi denunciado: quem fosse denunciado podia
-- apagar a conta e levar junto o histórico que a moderação precisa (e criar
-- outra conta limpa). Agora a denúncia fica, só sem o vínculo com a conta
-- (dono_id = null; a coluna aceita nulo e não tem chave estrangeira). As
-- denúncias que a pessoa FEZ continuam saindo com ela (são dado dela).
-- Única mudança na função: a linha do dono_id. Privilégios ficam como estão
-- (create or replace mantém os grants).

create or replace function public.delete_my_account(dry_run boolean default false)
 returns text
 language plpgsql
 security definer
 set search_path to 'public'
as $function$
declare uid uuid := auth.uid();
begin
  if uid is null then raise exception 'sem sessao'; end if;
  begin
    delete from denuncias where autor_id = uid;
    update denuncias set dono_id = null where dono_id = uid;
    delete from bloqueios where bloqueador_id = uid or bloqueado_id = uid;
    delete from spot_comments where user_id = uid;
    delete from spot_comments where spot_id in (select id from spots where user_id = uid);
    delete from follows  where follower_id = uid or following_id = uid;
    delete from invites  where user_id = uid;
    delete from spots    where user_id = uid;
    delete from trips    where user_id = uid;
    delete from profiles where id = uid;
    delete from auth.users where id = uid;
    if dry_run then raise exception 'SPOT_DRY_RUN'; end if;
  exception when others then
    if sqlerrm = 'SPOT_DRY_RUN' then return 'dry_run_ok'; end if;
    raise;
  end;
  return 'ok';
end;$function$;
