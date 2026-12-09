-- QuizPulse — Migration 002: Fonctions RPC autoritaires (anti-triche, scoring 7 mécaniques, matchmaking & ELO)

-- Utilitaire : normalisation de texte français (minuscules, sans accents ni ponctuation superflue)
create or replace function public.normalize_answer_text(raw_text text)
returns text
language sql
immutable
as $$
  select trim(regexp_replace(lower(public.unaccent(coalesce(raw_text, ''))), '[^a-z0-9\s]', '', 'g'));
$$;

-- Utilitaire : distance géographique Haversine (en km) pour la mécanique geo_pin
create or replace function public.haversine_km(lat1 double precision, lng1 double precision, lat2 double precision, lng2 double precision)
returns double precision
language sql
immutable
as $$
  select 6371.0 * 2.0 * asin(
    sqrt(
      power(sin(radians((lat2 - lat1) / 2.0)), 2) +
      cos(radians(lat1)) * cos(radians(lat2)) *
      power(sin(radians((lng2 - lng1) / 2.0)), 2)
    )
  );
$$;

-- Utilitaire : génération d'un code de salle lisible à 6 caractères (sans 0/O/1/I)
create or replace function public.generate_room_code()
returns text
language plpgsql
as $$
declare
  chars constant text := 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  result text := '';
  i int;
begin
  for i in 1..6 loop
    result := result || substr(chars, floor(random() * length(chars) + 1)::int, 1);
  end loop;
  return result;
end;
$$;

-- 1. Créer une salle privée
create or replace function public.create_private_room(p_settings jsonb default '{}'::jsonb)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_profile public.profiles%rowtype;
  v_code text;
  v_match_id uuid;
  v_total_rounds int := greatest(3, least(25, coalesce((p_settings ->> 'totalRounds')::int, 10)));
begin
  if v_uid is null then
    raise exception 'Authentification requise';
  end if;

  select * into v_profile from public.profiles where id = v_uid;
  if not found then
    insert into public.profiles (id) values (v_uid) returning * into v_profile;
  end if;

  loop
    v_code := public.generate_room_code();
    exit when not exists (select 1 from public.matches where code = v_code and status <> 'finished');
  end loop;

  insert into public.matches (mode, code, host_id, status, settings, total_rounds)
  values ('private', v_code, v_uid, 'lobby', p_settings, v_total_rounds)
  returning id into v_match_id;

  insert into public.match_players (match_id, player_id, username, avatar_emoji, avatar_color, is_ready, elo_before)
  values (v_match_id, v_uid, v_profile.username, v_profile.avatar_emoji, v_profile.avatar_color, true, v_profile.elo_rating);

  return jsonb_build_object('matchId', v_match_id, 'code', v_code);
end;
$$;

-- 2. Rejoindre une salle privée par code
create or replace function public.join_room_by_code(p_code text)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_profile public.profiles%rowtype;
  v_match public.matches%rowtype;
begin
  if v_uid is null then
    raise exception 'Authentification requise';
  end if;

  select * into v_match
  from public.matches
  where upper(code) = upper(trim(p_code)) and status = 'lobby'
  limit 1;

  if not found then
    raise exception 'Salle introuvable ou partie déjà lancée';
  end if;

  select * into v_profile from public.profiles where id = v_uid;
  if not found then
    insert into public.profiles (id) values (v_uid) returning * into v_profile;
  end if;

  insert into public.match_players (match_id, player_id, username, avatar_emoji, avatar_color, is_ready, elo_before)
  values (v_match.id, v_uid, v_profile.username, v_profile.avatar_emoji, v_profile.avatar_color, true, v_profile.elo_rating)
  on conflict (match_id, player_id) do nothing;

  return jsonb_build_object('matchId', v_match.id, 'code', v_match.code);
end;
$$;

-- 3. Démarrer une partie (sélection des questions & création des manches)
create or replace function public.start_match(p_match_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_match public.matches%rowtype;
  v_categories text[];
  v_types public.question_type[];
  v_duration int;
  v_q record;
  v_idx int := 0;
begin
  select * into v_match from public.matches where id = p_match_id for update;
  if not found then
    raise exception 'Partie introuvable';
  end if;
  if v_match.status <> 'lobby' then
    return jsonb_build_object('status', v_match.status, 'currentRound', v_match.current_round);
  end if;
  if v_match.host_id is not null and v_match.host_id <> v_uid then
    raise exception 'Seul l''hôte peut lancer la partie';
  end if;

  v_duration := greatest(8, least(30, coalesce((v_match.settings ->> 'durationSec')::int, 15)));

  if jsonb_typeof(v_match.settings -> 'categories') = 'array' and jsonb_array_length(v_match.settings -> 'categories') > 0 then
    select array_agg(val) into v_categories
    from jsonb_array_elements_text(v_match.settings -> 'categories') as val;
  end if;

  if jsonb_typeof(v_match.settings -> 'types') = 'array' and jsonb_array_length(v_match.settings -> 'types') > 0 then
    select array_agg(val::public.question_type) into v_types
    from jsonb_array_elements_text(v_match.settings -> 'types') as val;
  end if;

  for v_q in
    select * from public.questions
    where is_active = true
      and (v_categories is null or category_id = any(v_categories))
      and (v_types is null or type = any(v_types))
    order by random()
    limit v_match.total_rounds
  loop
    insert into public.match_rounds (
      match_id, round_index, category_id, type, difficulty,
      question_id, prompt_snapshot, solution_snapshot, explanation,
      duration_sec, started_at, ends_at
    ) values (
      v_match.id, v_idx, v_q.category_id, v_q.type, v_q.difficulty,
      v_q.id, v_q.prompt_payload, v_q.solution_payload, v_q.explanation,
      case when v_q.type = 'true_false' then least(v_duration, 10) else v_duration end,
      case when v_idx = 0 then now() + interval '2 seconds' else null end,
      case when v_idx = 0 then now() + interval '2 seconds' + make_interval(secs => case when v_q.type = 'true_false' then least(v_duration, 10) else v_duration end) else null end
    );
    v_idx := v_idx + 1;
  end loop;

  update public.matches
  set status = 'playing',
      current_round = 0,
      total_rounds = greatest(v_idx, 1),
      started_at = now()
  where id = v_match.id;

  return jsonb_build_object('status', 'playing', 'totalRounds', v_idx);
end;
$$;

-- 4. Récupérer la manche active (sans jamais exposer solution_snapshot avant révélation)
create or replace function public.get_active_round(p_match_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_match public.matches%rowtype;
  v_round public.match_rounds%rowtype;
  v_answered_count int;
  v_total_active int;
begin
  select * into v_match from public.matches where id = p_match_id;
  if not found then
    raise exception 'Partie introuvable';
  end if;

  select * into v_round
  from public.match_rounds
  where match_id = p_match_id and round_index = v_match.current_round;

  if not found then
    return null;
  end if;

  select count(*) into v_answered_count from public.round_answers where round_id = v_round.id;
  select count(*) into v_total_active from public.match_players where match_id = p_match_id and not is_eliminated;

  return jsonb_build_object(
    'id', v_round.id,
    'roundIndex', v_round.round_index,
    'totalRounds', v_match.total_rounds,
    'categoryId', v_round.category_id,
    'type', v_round.type,
    'difficulty', v_round.difficulty,
    'prompt', v_round.prompt_snapshot,
    'durationSec', v_round.duration_sec,
    'startedAt', v_round.started_at,
    'endsAt', v_round.ends_at,
    'revealedAt', v_round.revealed_at,
    'solution', case when v_round.revealed_at is not null then v_round.solution_snapshot else null end,
    'explanation', case when v_round.revealed_at is not null then v_round.explanation else null end,
    'answeredCount', v_answered_count,
    'activePlayersCount', v_total_active,
    'serverNow', now()
  );
end;
$$;

-- 5. Soumettre une réponse (scoring autoritaire serveur pour les 7 mécaniques)
create or replace function public.submit_answer(p_round_id uuid, p_answer jsonb)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_round public.match_rounds%rowtype;
  v_match public.matches%rowtype;
  v_player public.match_players%rowtype;
  v_now timestamptz := now();
  v_elapsed_ms int;
  v_duration_ms int;
  v_speed_ratio double precision;
  v_accuracy double precision := 0;
  v_is_correct boolean := false;
  v_points int := 0;
  v_new_streak int := 0;
  -- Variables de calcul par mécanique
  v_sol jsonb;
  v_user_text text;
  v_acc_text text;
  v_user_num double precision;
  v_target_num double precision;
  v_tolerance double precision;
  v_dist_km double precision;
  v_max_km double precision;
  v_order_matches int := 0;
  v_order_total int := 0;
  v_i int;
begin
  if v_uid is null then
    raise exception 'Authentification requise';
  end if;

  select * into v_round from public.match_rounds where id = p_round_id;
  if not found then
    raise exception 'Manche introuvable';
  end if;

  select * into v_match from public.matches where id = v_round.match_id;
  select * into v_player from public.match_players where match_id = v_round.match_id and player_id = v_uid for update;
  if not found or v_player.is_eliminated then
    raise exception 'Joueur non actif dans cette partie';
  end if;

  -- Tolérance réseau de 1.5s au-delà de ends_at
  if v_round.ends_at is not null and v_now > v_round.ends_at + interval '1500 milliseconds' then
    raise exception 'Temps écoulé';
  end if;

  v_duration_ms := greatest(1000, v_round.duration_sec * 1000);
  v_elapsed_ms := greatest(0, least(v_duration_ms, extract(epoch from (v_now - coalesce(v_round.started_at, v_now))) * 1000))::int;
  v_speed_ratio := greatest(0.0, least(1.0, 1.0 - (v_elapsed_ms::double precision / v_duration_ms::double precision)));
  v_sol := v_round.solution_snapshot;

  -- Évaluation polymorphe selon le type de question
  if v_round.type in ('mcq', 'visual_logic') then
    if (p_answer ->> 'choiceIndex')::int = (v_sol ->> 'correctIndex')::int then
      v_is_correct := true;
      v_accuracy := 1.0;
    end if;

  elsif v_round.type = 'true_false' then
    if (p_answer ->> 'value')::boolean = (v_sol ->> 'correctBoolean')::boolean then
      v_is_correct := true;
      v_accuracy := 1.0;
    end if;

  elsif v_round.type = 'quick_input' then
    v_user_text := public.normalize_answer_text(p_answer ->> 'text');
    for v_acc_text in select jsonb_array_elements_text(v_sol -> 'acceptedAnswers') loop
      v_acc_text := public.normalize_answer_text(v_acc_text);
      if v_user_text = v_acc_text or (length(v_acc_text) >= 5 and public.levenshtein(v_user_text, v_acc_text) <= 1) then
        v_is_correct := true;
        v_accuracy := 1.0;
        exit;
      end if;
    end loop;

  elsif v_round.type = 'slider_estimate' then
    v_user_num := (p_answer ->> 'value')::double precision;
    v_target_num := (v_sol ->> 'target')::double precision;
    v_tolerance := greatest(1.0, coalesce((v_sol ->> 'tolerance')::double precision, abs(v_target_num) * 0.25));
    v_accuracy := greatest(0.0, 1.0 - (abs(v_user_num - v_target_num) / v_tolerance));
    v_is_correct := v_accuracy >= 0.45;

  elsif v_round.type = 'ordering' then
    v_order_total := jsonb_array_length(v_sol -> 'correctOrder');
    if v_order_total > 0 and jsonb_array_length(p_answer -> 'order') = v_order_total then
      for v_i in 0..(v_order_total - 1) loop
        if (p_answer -> 'order' ->> v_i) = (v_sol -> 'correctOrder' ->> v_i) then
          v_order_matches := v_order_matches + 1;
        end if;
      end loop;
      v_accuracy := v_order_matches::double precision / v_order_total::double precision;
      v_is_correct := v_accuracy >= 0.5;
    end if;

  elsif v_round.type = 'geo_pin' then
    v_dist_km := public.haversine_km(
      (p_answer ->> 'lat')::double precision,
      (p_answer ->> 'lng')::double precision,
      (v_sol ->> 'lat')::double precision,
      (v_sol ->> 'lng')::double precision
    );
    v_max_km := greatest(200.0, coalesce((v_sol ->> 'maxRadiusKm')::double precision, 2500.0));
    v_accuracy := greatest(0.0, 1.0 - (v_dist_km / v_max_km));
    v_is_correct := v_accuracy >= 0.40;
  end if;

  -- Calcul du score (précision + bonus vitesse + bonus combo)
  if v_is_correct then
    v_new_streak := v_player.streak + 1;
    v_points := round((500.0 * v_accuracy) + (500.0 * v_accuracy * v_speed_ratio) + least(250, (v_new_streak - 1) * 50))::int;
  else
    v_new_streak := 0;
    v_points := round(200.0 * v_accuracy)::int;
  end if;

  insert into public.round_answers (
    round_id, match_id, player_id, answer_payload,
    is_correct, accuracy_score, points_awarded, response_time_ms, answered_at
  ) values (
    v_round.id, v_round.match_id, v_uid, p_answer,
    v_is_correct, v_accuracy, v_points, v_elapsed_ms, v_now
  )
  on conflict (round_id, player_id) do nothing;

  if found then
    update public.match_players
    set score = score + v_points,
        streak = v_new_streak,
        best_streak = greatest(best_streak, v_new_streak),
        lives = case when v_match.mode = 'battle_royale' and not v_is_correct then greatest(0, lives - 1) else lives end,
        is_eliminated = case when v_match.mode = 'battle_royale' and not v_is_correct and lives <= 1 then true else is_eliminated end
    where match_id = v_round.match_id and player_id = v_uid;
  end if;

  return jsonb_build_object(
    'accepted', true,
    'isCorrect', v_is_correct,
    'accuracy', v_accuracy,
    'pointsAwarded', v_points,
    'responseTimeMs', v_elapsed_ms,
    'streak', v_new_streak
  );
end;
$$;

-- 6. Révéler la manche et avancer à la suivante (idempotent)
create or replace function public.finalize_round(p_round_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_round public.match_rounds%rowtype;
  v_match public.matches%rowtype;
begin
  select * into v_round from public.match_rounds where id = p_round_id for update;
  if not found then
    raise exception 'Manche introuvable';
  end if;

  select * into v_match from public.matches where id = v_round.match_id for update;

  if v_round.revealed_at is null then
    -- En Battle Royale, les joueurs actifs qui n'ont pas répondu perdent une vie
    if v_match.mode = 'battle_royale' then
      update public.match_players mp
      set lives = greatest(0, lives - 1),
          streak = 0,
          is_eliminated = (lives <= 1)
      where mp.match_id = v_match.id
        and not mp.is_eliminated
        and not exists (
          select 1 from public.round_answers ra
          where ra.round_id = v_round.id and ra.player_id = mp.player_id
        );
    end if;

    update public.match_rounds set revealed_at = now() where id = v_round.id;
  end if;

  return jsonb_build_object(
    'solution', v_round.solution_snapshot,
    'explanation', v_round.explanation
  );
end;
$$;

-- 7. Passer à la manche suivante ou clôturer la partie (avec calcul ELO)
create or replace function public.advance_match(p_match_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_match public.matches%rowtype;
  v_next_idx int;
  v_next_round public.match_rounds%rowtype;
  v_alive_count int;
begin
  select * into v_match from public.matches where id = p_match_id for update;
  if not found then
    raise exception 'Partie introuvable';
  end if;

  v_next_idx := v_match.current_round + 1;
  select count(*) into v_alive_count from public.match_players where match_id = p_match_id and not is_eliminated;

  if v_next_idx >= v_match.total_rounds or (v_match.mode = 'battle_royale' and v_alive_count <= 1) then
    -- Classement final et mise à jour des profils / ELO
    with ranked as (
      select player_id, is_bot, score,
             row_number() over (order by is_eliminated asc, score desc, best_streak desc) as rnk,
             count(*) over () as total_p
      from public.match_players
      where match_id = p_match_id
    )
    update public.match_players mp
    set rank = r.rnk,
        elo_delta = case
          when v_match.mode in ('duel_1v1', 'arena', 'battle_royale') then
            round(((r.total_p - r.rnk)::double precision / greatest(1, r.total_p - 1) - 0.5) * 40)::int
          else 0
        end
    from ranked r
    where mp.match_id = p_match_id and mp.player_id = r.player_id;

    update public.profiles p
    set elo_rating = greatest(100, p.elo_rating + mp.elo_delta),
        games_played = p.games_played + 1,
        games_won = p.games_won + case when mp.rank = 1 then 1 else 0 end,
        crowns = p.crowns + case when v_match.mode = 'battle_royale' and mp.rank = 1 then 1 else 0 end,
        xp = p.xp + greatest(25, mp.score / 20),
        updated_at = now()
    from public.match_players mp
    where mp.match_id = p_match_id and mp.player_id = p.id and not mp.is_bot;

    update public.matches set status = 'finished', finished_at = now() where id = p_match_id;
    return jsonb_build_object('status', 'finished');
  end if;

  select * into v_next_round
  from public.match_rounds
  where match_id = p_match_id and round_index = v_next_idx;

  update public.match_rounds
  set started_at = now(),
      ends_at = now() + make_interval(secs => duration_sec)
  where id = v_next_round.id;

  update public.matches set current_round = v_next_idx where id = p_match_id;

  return jsonb_build_object('status', 'playing', 'currentRound', v_next_idx);
end;
$$;

-- 8. Matchmaking atomique (1v1 / Arène / Battle Royale)
create or replace function public.join_matchmaking(p_mode public.game_mode)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_profile public.profiles%rowtype;
  v_opponent record;
  v_opp_profile public.profiles%rowtype;
  v_match_id uuid;
begin
  if v_uid is null then
    raise exception 'Authentification requise';
  end if;

  select * into v_profile from public.profiles where id = v_uid;
  if not found then
    insert into public.profiles (id) values (v_uid) returning * into v_profile;
  end if;

  -- Cherche un adversaire en attente proche en ELO
  select * into v_opponent
  from public.matchmaking_queue
  where mode = p_mode
    and matched_match_id is null
    and user_id <> v_uid
    and joined_at > now() - interval '60 seconds'
  order by abs(elo_rating - v_profile.elo_rating) asc, joined_at asc
  limit 1
  for update skip locked;

  if found then
    select * into v_opp_profile from public.profiles where id = v_opponent.user_id;

    insert into public.matches (mode, host_id, status, total_rounds, settings)
    values (
      p_mode,
      v_uid,
      'lobby',
      case when p_mode = 'duel_1v1' then 7 when p_mode = 'battle_royale' then 12 else 8 end,
      jsonb_build_object('durationSec', 14)
    )
    returning id into v_match_id;

    insert into public.match_players (match_id, player_id, username, avatar_emoji, avatar_color, is_ready, elo_before)
    values
      (v_match_id, v_uid, v_profile.username, v_profile.avatar_emoji, v_profile.avatar_color, true, v_profile.elo_rating),
      (v_match_id, v_opp_profile.id, v_opp_profile.username, v_opp_profile.avatar_emoji, v_opp_profile.avatar_color, true, v_opp_profile.elo_rating);

    update public.matchmaking_queue set matched_match_id = v_match_id where user_id = v_opponent.user_id;
    delete from public.matchmaking_queue where user_id = v_uid;

    perform public.start_match(v_match_id);

    return jsonb_build_object('matched', true, 'matchId', v_match_id);
  end if;

  insert into public.matchmaking_queue (user_id, mode, elo_rating, matched_match_id, joined_at)
  values (v_uid, p_mode, v_profile.elo_rating, null, now())
  on conflict (user_id) do update
  set mode = excluded.mode, elo_rating = excluded.elo_rating, matched_match_id = null, joined_at = now();

  return jsonb_build_object('matched', false);
end;
$$;
