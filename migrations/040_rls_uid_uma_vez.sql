-- 040: as regras de segurança (RLS) calculam o auth.uid() UMA vez por consulta.
--
-- 30/11/2026, preparando a divulgação. auth.uid() cru numa política é
-- reavaliado LINHA POR LINHA; (select auth.uid()) vira um valor só por
-- consulta (recomendação do próprio Supabase, "auth_rls_initplan"). O que
-- cada regra permite NÃO muda: o texto é o mesmo, só com o auth.uid()
-- embrulhado. Gerado a partir do pg_policies do banco de produção.

begin;

alter policy "bloqueio: criar o proprio" on public."bloqueios"
  with check (((select auth.uid()) = bloqueador_id));
alter policy "bloqueio: desfazer o proprio" on public."bloqueios"
  using (((select auth.uid()) = bloqueador_id));
alter policy "bloqueio: ver os proprios" on public."bloqueios"
  using (((select auth.uid()) = bloqueador_id));
alter policy "dono desmarca cidade" on public."cidades_visitadas"
  using (((select auth.uid()) = user_id));
alter policy "dono marca cidade" on public."cidades_visitadas"
  with check (((select auth.uid()) = user_id));
alter policy "dono ve e amigo le cidades" on public."cidades_visitadas"
  using ((((select auth.uid()) = user_id) OR (EXISTS ( SELECT 1
   FROM follows
  WHERE ((follows.status = 'accepted'::text) AND (((follows.follower_id = (select auth.uid())) AND (follows.following_id = cidades_visitadas.user_id)) OR ((follows.following_id = (select auth.uid())) AND (follows.follower_id = cidades_visitadas.user_id))))))));
alter policy "curtir comentario visivel" on public."comentario_curtidas"
  with check (((user_id = (select auth.uid())) AND (EXISTS ( SELECT 1
   FROM spot_comments c
  WHERE (c.id = comentario_curtidas.comentario_id)))));
alter policy "descurtir comentario" on public."comentario_curtidas"
  using ((user_id = (select auth.uid())));
alter policy "denuncia: criar a propria" on public."denuncias"
  with check (((select auth.uid()) = autor_id));
alter policy "denuncia: ver as proprias" on public."denuncias"
  using (((select auth.uid()) = autor_id));
alter policy "delete own follow relation" on public."follows"
  using ((((select auth.uid()) = follower_id) OR ((select auth.uid()) = following_id)));
alter policy "insert own follow request" on public."follows"
  with check ((((select auth.uid()) = follower_id) AND (status = 'pending'::text) AND (follower_id <> following_id) AND (NOT ha_bloqueio(follower_id, following_id))));
alter policy "select own follow rows" on public."follows"
  using ((((select auth.uid()) = follower_id) OR ((select auth.uid()) = following_id)));
alter policy "update received follow request" on public."follows"
  using ((((select auth.uid()) = following_id) AND (status = 'pending'::text)))
  with check ((((select auth.uid()) = following_id) AND (status = 'accepted'::text) AND (follower_id <> following_id) AND (NOT ha_bloqueio(follower_id, following_id))));
alter policy "dono apaga os proprios convites" on public."invites"
  using (((select auth.uid()) = user_id));
alter policy "dono atualiza os proprios convites" on public."invites"
  using (((select auth.uid()) = user_id))
  with check (((select auth.uid()) = user_id));
alter policy "dono cria os proprios convites" on public."invites"
  with check (((select auth.uid()) = user_id));
alter policy "dono ve os proprios convites" on public."invites"
  using (((select auth.uid()) = user_id));
alter policy "dono chama amigo" on public."lista_membros"
  with check (((papel = 'membro'::text) AND dono_da_lista(lista_id) AND (EXISTS ( SELECT 1
   FROM follows f
  WHERE ((f.status = 'accepted'::text) AND (((f.follower_id = (select auth.uid())) AND (f.following_id = lista_membros.user_id)) OR ((f.following_id = (select auth.uid())) AND (f.follower_id = lista_membros.user_id)))))) AND (NOT ha_bloqueio((select auth.uid()), user_id))));
alter policy "dono entra na propria lista" on public."lista_membros"
  with check (((papel = 'dono'::text) AND (user_id = (select auth.uid())) AND dono_da_lista(lista_id)));
alter policy "sair ou tirar da lista" on public."lista_membros"
  using ((((user_id = (select auth.uid())) AND (papel = 'membro'::text)) OR (dono_da_lista(lista_id) AND (papel = 'membro'::text))));
alter policy "por spot na minha lista" on public."lista_spots"
  with check (((posto_por = (select auth.uid())) AND sou_da_lista(lista_id) AND ((spot_id IS NULL) OR (EXISTS ( SELECT 1
   FROM spots s
  WHERE ((s.id = lista_spots.spot_id) AND (s.user_id = (select auth.uid()))))))));
alter policy "tirar spot da lista" on public."lista_spots"
  using (((posto_por = (select auth.uid())) OR dono_da_lista(lista_id)));
alter policy "apagar lista minha" on public."listas"
  using ((dono_id = (select auth.uid())));
alter policy "criar lista minha" on public."listas"
  with check ((dono_id = (select auth.uid())));
alter policy "mudar lista minha" on public."listas"
  using ((dono_id = (select auth.uid())))
  with check ((dono_id = (select auth.uid())));
alter policy "ver lista que sou" on public."listas"
  using (((dono_id = (select auth.uid())) OR sou_da_lista(id)));
alter policy "profiles viewable by self or accepted friend" on public."profiles"
  using ((((select auth.uid()) = id) OR (EXISTS ( SELECT 1
   FROM follows
  WHERE ((follows.status = 'accepted'::text) AND (((follows.follower_id = (select auth.uid())) AND (follows.following_id = profiles.id)) OR ((follows.following_id = (select auth.uid())) AND (follows.follower_id = profiles.id))))))));
alter policy "users can insert own profile" on public."profiles"
  with check (((select auth.uid()) = id));
alter policy "users can update own profile" on public."profiles"
  using (((select auth.uid()) = id))
  with check (((select auth.uid()) = id));
alter policy "push_tokens_apaga_proprio" on public."push_tokens"
  using ((user_id = (select auth.uid())));
alter policy "push_tokens_atualiza_proprio" on public."push_tokens"
  using ((user_id = (select auth.uid())))
  with check ((user_id = (select auth.uid())));
alter policy "push_tokens_insere_proprio" on public."push_tokens"
  with check ((user_id = (select auth.uid())));
alter policy "push_tokens_leitura_propria" on public."push_tokens"
  using ((user_id = (select auth.uid())));
alter policy "apagar comentario proprio ou do meu spot" on public."spot_comments"
  using ((((select auth.uid()) = user_id) OR (EXISTS ( SELECT 1
   FROM spots s
  WHERE ((s.id = spot_comments.spot_id) AND (s.user_id = (select auth.uid())))))));
alter policy "comentar em spot visivel" on public."spot_comments"
  with check ((((select auth.uid()) = user_id) AND (EXISTS ( SELECT 1
   FROM spots s
  WHERE (s.id = spot_comments.spot_id)))));
alter policy "curtir spot visivel" on public."spot_curtidas"
  with check (((user_id = (select auth.uid())) AND (EXISTS ( SELECT 1
   FROM spots s
  WHERE (s.id = spot_curtidas.spot_id)))));
alter policy "descurtir" on public."spot_curtidas"
  using ((user_id = (select auth.uid())));
alter policy "dono poe foto" on public."spot_fotos"
  with check ((((select auth.uid()) = user_id) AND (EXISTS ( SELECT 1
   FROM spots s
  WHERE ((s.id = spot_fotos.spot_id) AND (s.user_id = (select auth.uid())))))));
alter policy "dono tira foto" on public."spot_fotos"
  using (((select auth.uid()) = user_id));
alter policy "friends can view spots" on public."spots"
  using ((((select auth.uid()) = user_id) OR (EXISTS ( SELECT 1
   FROM follows
  WHERE ((follows.status = 'accepted'::text) AND (((follows.follower_id = (select auth.uid())) AND (follows.following_id = spots.user_id)) OR ((follows.following_id = (select auth.uid())) AND (follows.follower_id = spots.user_id))))))));
alter policy "own or friends can view spots" on public."spots"
  using ((((select auth.uid()) = user_id) OR ((EXISTS ( SELECT 1
   FROM follows
  WHERE ((follows.status = 'accepted'::text) AND (((follows.follower_id = (select auth.uid())) AND (follows.following_id = spots.user_id)) OR ((follows.following_id = (select auth.uid())) AND (follows.follower_id = spots.user_id)))))) AND (NOT ((status = 'want'::text) AND (trip_id IS NOT NULL) AND viagem_privada(trip_id))))));
alter policy "spots_delete" on public."spots"
  using (((select auth.uid()) = user_id));
alter policy "spots_insert" on public."spots"
  with check (((select auth.uid()) = user_id));
alter policy "spots_select" on public."spots"
  using (((select auth.uid()) = user_id));
alter policy "spots_update" on public."spots"
  using (((select auth.uid()) = user_id));
alter policy "users can delete own spots" on public."spots"
  using (((select auth.uid()) = user_id));
alter policy "users can insert own spots" on public."spots"
  with check ((((select auth.uid()) = user_id) AND ((trip_id IS NULL) OR (EXISTS ( SELECT 1
   FROM trips t
  WHERE ((t.id = spots.trip_id) AND (t.user_id = (select auth.uid()))))))));
alter policy "users can update own spots" on public."spots"
  using (((select auth.uid()) = user_id))
  with check ((((select auth.uid()) = user_id) AND ((trip_id IS NULL) OR (EXISTS ( SELECT 1
   FROM trips t
  WHERE ((t.id = spots.trip_id) AND (t.user_id = (select auth.uid()))))))));
alter policy "friends can view trips" on public."trips"
  using ((((select auth.uid()) = user_id) OR (EXISTS ( SELECT 1
   FROM follows
  WHERE ((follows.status = 'accepted'::text) AND (((follows.follower_id = (select auth.uid())) AND (follows.following_id = trips.user_id)) OR ((follows.following_id = (select auth.uid())) AND (follows.follower_id = trips.user_id))))))));
alter policy "own or friends can view trips" on public."trips"
  using ((((select auth.uid()) = user_id) OR ((EXISTS ( SELECT 1
   FROM follows
  WHERE ((follows.status = 'accepted'::text) AND (((follows.follower_id = (select auth.uid())) AND (follows.following_id = trips.user_id)) OR ((follows.following_id = (select auth.uid())) AND (follows.follower_id = trips.user_id)))))) AND (NOT (privada AND viagem_sem_fui(id))))));
alter policy "trips_delete" on public."trips"
  using (((select auth.uid()) = user_id));
alter policy "trips_insert" on public."trips"
  with check (((select auth.uid()) = user_id));
alter policy "trips_select" on public."trips"
  using (((select auth.uid()) = user_id));
alter policy "trips_update" on public."trips"
  using (((select auth.uid()) = user_id));
alter policy "users can delete own trips" on public."trips"
  using (((select auth.uid()) = user_id));
alter policy "users can insert own trips" on public."trips"
  with check (((select auth.uid()) = user_id));
alter policy "users can update own trips" on public."trips"
  using (((select auth.uid()) = user_id))
  with check (((select auth.uid()) = user_id));

commit;
