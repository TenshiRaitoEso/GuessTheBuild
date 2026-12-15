-- À exécuter une fois dans Supabase > SQL Editor (remplace les anciennes fonctions de pseudo simple)
drop function if exists leaderboard();
drop function if exists join_or_login(text, text);
drop function if exists submit_game(text, text, text);
drop function if exists submit_game(text, text, int, int, int, int);
drop function if exists submit_score(text, text);
create extension if not exists pgcrypto with schema extensions;

create table if not exists gb_players(
  key text primary key, pseudo text not null, pass_hash text not null,
  total_score int not null default 0, best_score int not null default 0, games int not null default 0,
  correct int not null default 0, answered int not null default 0, best_streak int not null default 0,
  updated_at timestamptz not null default now());
alter table gb_players enable row level security; -- aucune policy : accès uniquement via les fonctions ci-dessous

create or replace function join_or_login(p_user text, p_hash text) returns json
language plpgsql security definer set search_path=public,extensions as $$
declare r gb_players;
begin
  if p_user !~ '^[A-Za-z0-9_-]{3,20}$' or char_length(p_hash)<>64 then raise exception 'Données invalides'; end if;
  select * into r from gb_players where key=lower(p_user);
  if not found then
    insert into gb_players(key,pseudo,pass_hash) values (lower(p_user),p_user,crypt(p_hash,gen_salt('bf'))) returning * into r;
  elsif r.pass_hash<>crypt(p_hash,r.pass_hash) then raise exception 'Mot de passe incorrect'; end if;
  return json_build_object('username',r.pseudo,'total_score',r.total_score,'best_score',r.best_score,'games',r.games);
end $$;

-- p_results : 10 caractères '1' (bonne réponse) / '0'. Le score est recalculé ici, jamais fourni par le client.
create or replace function submit_game(p_user text, p_hash text, p_results text) returns json
language plpgsql security definer set search_path=public,extensions as $$
declare r gb_players; s int:=0; st int:=0; b int:=0; c int:=0; i int;
begin
  select * into r from gb_players where key=lower(p_user);
  if not found or r.pass_hash<>crypt(p_hash,r.pass_hash) then raise exception 'Authentification invalide'; end if;
  if p_results !~ '^[01]{10}$' then raise exception 'Données invalides'; end if;
  for i in 1..10 loop
    if substr(p_results,i,1)='1' then st:=st+1; c:=c+1; b:=greatest(b,st); s:=s+100+25*(st-1); else st:=0; end if;
  end loop;
  update gb_players set total_score=total_score+s, best_score=greatest(best_score,s), games=games+1, correct=correct+c,
    answered=answered+10, best_streak=greatest(best_streak,b), updated_at=now()
  where key=r.key returning * into r;
  return json_build_object('score',s,'total_score',r.total_score,'best_score',r.best_score,'games',r.games);
end $$;

create or replace function leaderboard() returns table(username text,total_score int,best_score int,games int,correct int,answered int,best_streak int)
language sql security definer set search_path=public as $$
  select pseudo,total_score,best_score,games,correct,answered,best_streak from gb_players order by total_score desc, updated_at limit 100 $$;

grant execute on function join_or_login, submit_game, leaderboard to anon;
