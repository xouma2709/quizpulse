-- QuizPulse — Migration 001: Schéma principal, RLS anti-triche et publication Realtime
-- À exécuter dans l'éditeur SQL Supabase (ou via `supabase db push`)

-- Extensions utiles pour le scoring tolérant (accents + distance de Levenshtein)
create extension if not exists pgcrypto;
create extension if not exists unaccent;
create extension if not exists fuzzystrmatch;

-- Enums
do $$ begin
  create type public.question_type as enum (
    'mcq',
    'true_false',
    'quick_input',
    'slider_estimate',
    'ordering',
    'geo_pin',
    'visual_logic'
  );
exception when duplicate_object then null;
end $$;

do $$ begin
  create type public.game_mode as enum (
    'private',
    'duel_1v1',
    'arena',
    'battle_royale',
    'daily',
    'solo'
  );
exception when duplicate_object then null;
end $$;

do $$ begin
  create type public.match_status as enum (
    'lobby',
    'playing',
    'finished'
  );
exception when duplicate_object then null;
end $$;

-- 1. Profils joueurs (créés automatiquement lors de la connexion anonyme ou OAuth)
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  username text not null default 'Joueur',
  avatar_emoji text not null default '⚡',
  avatar_color text not null default '#FF5A36',
  elo_rating int not null default 1000,
  crowns int not null default 0,
  xp int not null default 0,
  games_played int not null default 0,
  games_won int not null default 0,
  daily_streak int not null default 0,
  last_daily_date date,
  category_stats jsonb not null default '{}'::jsonb,
  is_guest boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- 2. Catégories
create table if not exists public.categories (
  id text primary key,
  name text not null,
  description text not null default '',
  icon text not null default 'sparkles',
  color text not null default '#FF5A36',
  is_procedural boolean not null default false,
  sort_order int not null default 0
);

-- 3. Banque de questions (accès direct bloqué via RLS pour empêcher toute triche)
create table if not exists public.questions (
  id uuid primary key default gen_random_uuid(),
  category_id text not null references public.categories(id),
  type public.question_type not null,
  difficulty smallint not null default 2 check (difficulty between 1 and 5),
  prompt_payload jsonb not null,
  solution_payload jsonb not null,
  explanation text not null default '',
  locale text not null default 'fr',
  is_active boolean not null default true,
  created_at timestamptz not null default now()
);

create index if not exists idx_questions_cat_type_diff
  on public.questions (category_id, type, difficulty)
  where is_active = true;

-- 4. Parties / Salles
create table if not exists public.matches (
  id uuid primary key default gen_random_uuid(),
  mode public.game_mode not null,
  code text unique,
  host_id uuid references public.profiles(id) on delete set null,
  status public.match_status not null default 'lobby',
  settings jsonb not null default '{}'::jsonb,
  current_round int not null default 0,
  total_rounds int not null default 10,
  created_at timestamptz not null default now(),
  started_at timestamptz,
  finished_at timestamptz
);

create index if not exists idx_matches_code on public.matches (code) where code is not null;
create index if not exists idx_matches_status_mode on public.matches (status, mode);

-- 5. Joueurs dans une partie (humains + bots calibrés éventuels)
create table if not exists public.match_players (
  match_id uuid not null references public.matches(id) on delete cascade,
  player_id uuid not null,
  is_bot boolean not null default false,
  username text not null,
  avatar_emoji text not null default '⚡',
  avatar_color text not null default '#FF5A36',
  score int not null default 0,
  streak int not null default 0,
  best_streak int not null default 0,
  lives int not null default 2,
  is_eliminated boolean not null default false,
  is_ready boolean not null default false,
  elo_before int not null default 1000,
  elo_delta int not null default 0,
  rank int,
  joined_at timestamptz not null default now(),
  primary key (match_id, player_id)
);

-- 6. Manches d'une partie (contient solution_snapshot -> protégé par RLS, lu via RPC uniquement)
create table if not exists public.match_rounds (
  id uuid primary key default gen_random_uuid(),
  match_id uuid not null references public.matches(id) on delete cascade,
  round_index int not null,
  category_id text not null,
  type public.question_type not null,
  difficulty smallint not null default 2,
  question_id uuid references public.questions(id) on delete set null,
  prompt_snapshot jsonb not null,
  solution_snapshot jsonb not null,
  explanation text not null default '',
  duration_sec int not null default 15,
  started_at timestamptz,
  ends_at timestamptz,
  revealed_at timestamptz,
  unique (match_id, round_index)
);

-- 7. Réponses des joueurs (horodatées par Postgres now())
create table if not exists public.round_answers (
  id uuid primary key default gen_random_uuid(),
  round_id uuid not null references public.match_rounds(id) on delete cascade,
  match_id uuid not null references public.matches(id) on delete cascade,
  player_id uuid not null,
  answer_payload jsonb not null,
  is_correct boolean not null default false,
  accuracy_score numeric(5, 4) not null default 0,
  points_awarded int not null default 0,
  response_time_ms int not null default 0,
  answered_at timestamptz not null default now(),
  unique (round_id, player_id)
);

create index if not exists idx_round_answers_round on public.round_answers (round_id);

-- 8. File de matchmaking temps réel
create table if not exists public.matchmaking_queue (
  user_id uuid primary key references public.profiles(id) on delete cascade,
  mode public.game_mode not null,
  elo_rating int not null default 1000,
  matched_match_id uuid references public.matches(id) on delete set null,
  joined_at timestamptz not null default now()
);

create index if not exists idx_mm_queue_mode_elo
  on public.matchmaking_queue (mode, elo_rating, joined_at)
  where matched_match_id is null;

-- 9. Défi quotidien & classements journaliers
create table if not exists public.daily_challenges (
  challenge_date date primary key,
  question_ids uuid[] not null,
  created_at timestamptz not null default now()
);

create table if not exists public.daily_attempts (
  challenge_date date not null references public.daily_challenges(challenge_date) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  score int not null default 0,
  correct_count int not null default 0,
  results_grid text not null default '',
  completed_at timestamptz not null default now(),
  primary key (challenge_date, user_id)
);

create index if not exists idx_daily_attempts_score
  on public.daily_attempts (challenge_date, score desc, completed_at asc);

-- Trigger : création automatique de profil à l'inscription (y compris anonyme)
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  default_name text;
begin
  default_name := coalesce(
    new.raw_user_meta_data ->> 'username',
    'Joueur' || lpad((floor(random() * 9000) + 1000)::int::text, 4, '0')
  );
  insert into public.profiles (id, username, is_guest)
  values (new.id, default_name, coalesce(new.is_anonymous, true))
  on conflict (id) do nothing;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute procedure public.handle_new_user();

-- ============================================================
-- ROW LEVEL SECURITY (RLS) — Anti-triche strict
-- ============================================================

alter table public.profiles enable row level security;
alter table public.categories enable row level security;
alter table public.questions enable row level security;
alter table public.matches enable row level security;
alter table public.match_players enable row level security;
alter table public.match_rounds enable row level security;
alter table public.round_answers enable row level security;
alter table public.matchmaking_queue enable row level security;
alter table public.daily_challenges enable row level security;
alter table public.daily_attempts enable row level security;

-- Profiles : lecture publique (classements), écriture sur soi uniquement
create policy "profiles_select_all" on public.profiles
  for select using (true);
create policy "profiles_update_own" on public.profiles
  for update using (auth.uid() = id);
create policy "profiles_insert_own" on public.profiles
  for insert with check (auth.uid() = id);

-- Categories : lecture publique
create policy "categories_select_all" on public.categories
  for select using (true);

-- Questions : AUCUNE politique SELECT pour les clients (accès exclusif via RPC SECURITY DEFINER)
-- Match_rounds : AUCUNE politique SELECT directe (contient solution_snapshot -> lu via RPC uniquement)

-- Matches : lisibles par tout joueur authentifié (pour rejoindre via code / voir statut)
create policy "matches_select_auth" on public.matches
  for select to authenticated using (true);

-- Match players : lisibles par les joueurs authentifiés, mise à jour is_ready par soi-même
create policy "match_players_select_auth" on public.match_players
  for select to authenticated using (true);
create policy "match_players_update_self" on public.match_players
  for update to authenticated using (auth.uid() = player_id);

-- Round answers : les joueurs voient leurs réponses ou les réponses des manches révélées
create policy "round_answers_select_own_or_revealed" on public.round_answers
  for select to authenticated using (
    auth.uid() = player_id
    or exists (
      select 1 from public.match_rounds mr
      where mr.id = round_answers.round_id and mr.revealed_at is not null
    )
  );

-- Matchmaking queue : accès à sa propre ligne uniquement
create policy "mm_queue_own" on public.matchmaking_queue
  for all to authenticated using (auth.uid() = user_id) with check (auth.uid() = user_id);

-- Daily attempts : lecture publique (leaderboard), écriture via RPC
create policy "daily_attempts_select_all" on public.daily_attempts
  for select using (true);

-- Activation Supabase Realtime sur les tables temps réel
do $$ begin
  alter publication supabase_realtime add table public.matches;
exception when duplicate_object then null;
end $$;
do $$ begin
  alter publication supabase_realtime add table public.match_players;
exception when duplicate_object then null;
end $$;
do $$ begin
  alter publication supabase_realtime add table public.round_answers;
exception when duplicate_object then null;
end $$;
do $$ begin
  alter publication supabase_realtime add table public.matchmaking_queue;
exception when duplicate_object then null;
end $$;
