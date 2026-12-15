-- À exécuter une fois dans Supabase > SQL Editor
create table if not exists players(
  username text primary key check (char_length(username) between 3 and 20),
  pass_hash text not null,
  best_score int not null default 0, games int not null default 0,
  correct int not null default 0, answered int not null default 0,
  best_streak int not null default 0, updated_at timestamptz not null default now());
alter table players enable row level security; -- aucune policy : accès uniquement via les fonctions ci-dessous

create or replace function join_or_login(p_user text, p_hash text) returns json
language plpgsql security definer set search_path=public as $$
declare r players;
begin
  if p_user !~ '^[[:alnum:]_-]{3,20}$' or char_length(p_hash)<>64 then raise exception 'Données invalides'; end if;
  select * into r from players where lower(username)=lower(p_user);
  if not found then insert into players(username,pass_hash) values (p_user,p_hash) returning * into r;
  elsif r.pass_hash<>p_hash then raise exception 'Mot de passe incorrect'; end if;
  return json_build_object('username',r.username,'best_score',r.best_score,'games',r.games);
end $$;

create or replace function submit_game(p_user text, p_hash text, p_score int, p_correct int, p_answered int, p_streak int) returns json
language plpgsql security definer set search_path=public as $$
declare r players;
begin
  select * into r from players where lower(username)=lower(p_user) and pass_hash=p_hash;
  if not found then raise exception 'Authentification invalide'; end if;
  if p_answered<1 or p_answered>10 or p_correct<0 or p_correct>p_answered or p_streak<0 or p_streak>p_correct or p_score<0 or p_score>2200 then raise exception 'Score invalide'; end if;
  update players set best_score=greatest(best_score,p_score), games=games+1, correct=correct+p_correct,
    answered=answered+p_answered, best_streak=greatest(best_streak,p_streak), updated_at=now()
  where username=r.username returning * into r;
  return json_build_object('best_score',r.best_score);
end $$;

create or replace function leaderboard() returns table(username text,best_score int,games int,correct int,answered int,best_streak int)
language sql security definer set search_path=public as $$
  select username,best_score,games,correct,answered,best_streak from players order by best_score desc, updated_at limit 100 $$;

grant execute on function join_or_login, submit_game, leaderboard to anon;
