-- QuizPulse — Migration 003: RPC sécurisée pour enregistrer le Défi Quotidien dans daily_attempts

create or replace function public.submit_daily_attempt(
  p_date date,
  p_score int,
  p_correct_count int,
  p_results_grid text
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_profile public.profiles%rowtype;
  v_streak int := 1;
begin
  if v_uid is null then
    raise exception 'Authentification requise';
  end if;

  -- S'assure que le défi du jour existe (FK daily_challenges)
  insert into public.daily_challenges (challenge_date, question_ids)
  values (p_date, '{}'::uuid[])
  on conflict (challenge_date) do nothing;

  -- Enregistre (ou garde le meilleur score) la tentative du joueur
  insert into public.daily_attempts (challenge_date, user_id, score, correct_count, results_grid, completed_at)
  values (p_date, v_uid, greatest(0, p_score), greatest(0, least(10, p_correct_count)), coalesce(p_results_grid, ''), now())
  on conflict (challenge_date, user_id) do update
  set score = greatest(public.daily_attempts.score, excluded.score),
      correct_count = case when excluded.score >= public.daily_attempts.score then excluded.correct_count else public.daily_attempts.correct_count end,
      results_grid = case when excluded.score >= public.daily_attempts.score then excluded.results_grid else public.daily_attempts.results_grid end,
      completed_at = now();

  select * into v_profile from public.profiles where id = v_uid;
  if found then
    if v_profile.last_daily_date = p_date then
      v_streak := greatest(1, v_profile.daily_streak);
    elsif v_profile.last_daily_date = (p_date - interval '1 day')::date then
      v_streak := v_profile.daily_streak + 1;
    else
      v_streak := 1;
    end if;

    update public.profiles
    set daily_streak = v_streak,
        last_daily_date = p_date,
        xp = xp + greatest(50, round(greatest(0, p_score) / 12.0)::int),
        updated_at = now()
    where id = v_uid;
  end if;

  return jsonb_build_object('ok', true, 'streak', v_streak);
end;
$$;
