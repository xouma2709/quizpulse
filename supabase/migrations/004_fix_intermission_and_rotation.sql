-- QuizPulse — Migration 004:
-- 1) Corrige le blocage RLS qui masquait les réponses/points des autres joueurs dans l'entre-deux questions
-- 2) Renvoie playerAnswers directement dans get_active_round() dès la révélation (1 seul appel, 100% fiable)
-- 3) Ajoute la rotation anti-répétition dans start_match() sur les 600 questions (priorité aux questions jamais vues)

-- Helper SECURITY DEFINER pour éviter le blocage RLS de match_rounds dans la policy de round_answers
create or replace function public.is_round_revealed(p_round_id uuid)
returns boolean
language sql
security definer
stable
set search_path = public
as $$
  select exists (
    select 1 from public.match_rounds
    where id = p_round_id and revealed_at is not null
  );
$$;

-- Remplace la policy RLS de round_answers pour qu'elle fonctionne réellement après révélation
drop policy if exists "round_answers_select_own_or_revealed" on public.round_answers;
create policy "round_answers_select_own_or_revealed" on public.round_answers
  for select to authenticated using (
    auth.uid() = player_id
    or public.is_round_revealed(round_id)
  );

-- Met à jour get_active_round() pour inclure directement playerAnswers (réponse + points + temps de chaque joueur)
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
  v_player_answers jsonb := null;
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

  if v_round.revealed_at is not null then
    select coalesce(
      jsonb_agg(
        jsonb_build_object(
          'playerId', mp.player_id,
          'username', mp.username,
          'avatarEmoji', mp.avatar_emoji,
          'avatarColor', mp.avatar_color,
          'answered', (ra.id is not null),
          'answer', ra.answer_payload,
          'isCorrect', coalesce(ra.is_correct, false),
          'accuracy', coalesce(ra.accuracy_score, 0),
          'pointsAwarded', coalesce(ra.points_awarded, 0),
          'responseTimeMs', coalesce(ra.response_time_ms, v_round.duration_sec * 1000)
        )
        order by coalesce(ra.points_awarded, 0) desc, coalesce(ra.response_time_ms, 999999) asc
      ),
      '[]'::jsonb
    )
    into v_player_answers
    from public.match_players mp
    left join public.round_answers ra
      on ra.round_id = v_round.id and ra.player_id = mp.player_id
    where mp.match_id = p_match_id;
  end if;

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
    'playerAnswers', v_player_answers,
    'serverNow', now()
  );
end;
$$;

-- Met à jour start_match() avec anti-répétition intelligente :
-- Priorité stricte aux questions JAMAIS vues par les joueurs de la salle, puis les plus anciennes !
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
    with room_players as (
      select player_id from public.match_players where match_id = v_match.id
    ),
    seen_history as (
      select mr.question_id,
             count(*) as seen_count,
             max(coalesce(mr.started_at, m.created_at)) as last_seen_at
      from public.match_rounds mr
      join public.matches m on m.id = mr.match_id
      join public.match_players mp on mp.match_id = mr.match_id
      where mr.question_id is not null
        and mp.player_id in (select player_id from room_players)
      group by mr.question_id
    )
    select q.*
    from public.questions q
    left join seen_history sh on sh.question_id = q.id
    where q.is_active = true
      and (v_categories is null or q.category_id = any(v_categories))
      and (v_types is null or q.type = any(v_types))
    order by
      coalesce(sh.seen_count, 0) asc,
      coalesce(sh.last_seen_at, '1970-01-01'::timestamptz) asc,
      random()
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
