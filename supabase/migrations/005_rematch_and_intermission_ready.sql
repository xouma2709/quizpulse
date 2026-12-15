-- QuizPulse — Migration 005:
-- 1) Système "Prêt !" (mark_round_ready) entre deux questions (max 10s, passage instantané quand tous sont prêts)
-- 2) Garde-fou anti double-passage dans advance_match(p_match_id, p_expected_round)
-- 3) Bouton "Rejouer" automatique avec exactement les mêmes joueurs (rematch_match)

-- 1. finalize_round : remet is_ready = false pour les humains au début de l'entre-deux questions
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

    -- Réinitialise l'état "Prêt" des joueurs humains pour l'écran d'entre-deux questions
    update public.match_players
    set is_ready = is_bot
    where match_id = v_match.id;

    update public.match_rounds set revealed_at = now() where id = v_round.id;
  end if;

  return jsonb_build_object(
    'solution', v_round.solution_snapshot,
    'explanation', v_round.explanation
  );
end;
$$;

-- 2. advance_match sécurisé (idempotent grâce à p_expected_round optionnel)
drop function if exists public.advance_match(uuid);
create or replace function public.advance_match(p_match_id uuid, p_expected_round int default null)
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

  if v_match.status <> 'playing' then
    return jsonb_build_object('status', v_match.status, 'currentRound', v_match.current_round);
  end if;

  if p_expected_round is not null and v_match.current_round <> p_expected_round then
    return jsonb_build_object('status', v_match.status, 'currentRound', v_match.current_round, 'skipped', true);
  end if;

  v_next_idx := v_match.current_round + 1;
  select count(*) into v_alive_count from public.match_players where match_id = p_match_id and not is_eliminated;

  if v_next_idx >= v_match.total_rounds or (v_match.mode = 'battle_royale' and v_alive_count <= 1) then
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

  update public.match_players set is_ready = false where match_id = p_match_id and not is_bot;
  update public.matches set current_round = v_next_idx where id = p_match_id;

  return jsonb_build_object('status', 'playing', 'currentRound', v_next_idx);
end;
$$;

-- 3. mark_round_ready : chaque joueur indique qu'il est prêt ; dès que tous les humains sont prêts, on passe à la suite !
create or replace function public.mark_round_ready(p_round_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_round public.match_rounds%rowtype;
  v_match public.matches%rowtype;
  v_ready_count int;
  v_total_humans int;
  v_advanced boolean := false;
begin
  if v_uid is null then
    raise exception 'Authentification requise';
  end if;

  select * into v_round from public.match_rounds where id = p_round_id;
  if not found then
    raise exception 'Manche introuvable';
  end if;

  select * into v_match from public.matches where id = v_round.match_id for update;
  if not found or v_match.status <> 'playing' or v_match.current_round <> v_round.round_index then
    return jsonb_build_object('advanced', true);
  end if;

  if v_round.revealed_at is null then
    return jsonb_build_object('advanced', false, 'readyCount', 0, 'totalHumans', 0);
  end if;

  update public.match_players
  set is_ready = true
  where match_id = v_match.id and player_id = v_uid;

  select
    count(*) filter (where not is_bot and is_ready),
    count(*) filter (where not is_bot)
  into v_ready_count, v_total_humans
  from public.match_players
  where match_id = v_match.id;

  if v_total_humans > 0 and v_ready_count >= v_total_humans then
    perform public.advance_match(v_match.id, v_round.round_index);
    v_advanced := true;
  end if;

  return jsonb_build_object(
    'readyCount', v_ready_count,
    'totalHumans', v_total_humans,
    'advanced', v_advanced
  );
end;
$$;

-- 4. rematch_match : relance immédiatement une nouvelle partie avec EXACTEMENT les mêmes joueurs et paramètres (idempotent)
create or replace function public.rematch_match(p_match_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_old public.matches%rowtype;
  v_existing_rematch text;
  v_clean_settings jsonb;
  v_code text;
  v_new_match_id uuid;
begin
  if v_uid is null then
    raise exception 'Authentification requise';
  end if;

  select * into v_old from public.matches where id = p_match_id for update;
  if not found then
    raise exception 'Partie introuvable';
  end if;

  -- Si un autre joueur vient déjà de cliquer sur Rejouer, renvoie la même nouvelle partie !
  v_existing_rematch := v_old.settings ->> 'rematchMatchId';
  if v_existing_rematch is not null and v_existing_rematch <> '' then
    return jsonb_build_object('matchId', v_existing_rematch::uuid);
  end if;

  v_clean_settings := coalesce(v_old.settings, '{}'::jsonb) - 'rematchMatchId';

  loop
    v_code := public.generate_room_code();
    exit when not exists (select 1 from public.matches where code = v_code and status <> 'finished');
  end loop;

  insert into public.matches (mode, code, host_id, status, settings, total_rounds)
  values (v_old.mode, v_code, v_uid, 'lobby', v_clean_settings, v_old.total_rounds)
  returning id into v_new_match_id;

  -- Copie tous les joueurs de l'ancienne partie avec scores remis à 0
  insert into public.match_players (
    match_id, player_id, is_bot, username, avatar_emoji, avatar_color,
    score, streak, best_streak, lives, is_eliminated, is_ready, elo_before, elo_delta
  )
  select
    v_new_match_id,
    mp.player_id,
    mp.is_bot,
    coalesce(p.username, mp.username),
    coalesce(p.avatar_emoji, mp.avatar_emoji),
    coalesce(p.avatar_color, mp.avatar_color),
    0, 0, 0,
    case when v_old.mode = 'battle_royale' then 2 else 99 end,
    false, true,
    coalesce(p.elo_rating, mp.elo_before),
    0
  from public.match_players mp
  left join public.profiles p on p.id = mp.player_id
  where mp.match_id = v_old.id;

  -- Enregistre le lien vers la nouvelle partie sur l'ancienne (les autres téléphones suivent automatiquement)
  update public.matches
  set settings = coalesce(settings, '{}'::jsonb) || jsonb_build_object('rematchMatchId', v_new_match_id::text)
  where id = v_old.id;

  -- Démarre immédiatement la nouvelle partie (avec anti-répétition automatique !)
  perform public.start_match(v_new_match_id);

  return jsonb_build_object('matchId', v_new_match_id, 'code', v_code);
end;
$$;
