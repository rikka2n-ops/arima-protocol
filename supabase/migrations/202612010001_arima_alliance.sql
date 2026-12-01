-- ARIMA ALLIANCE v1: additive schema. Personal task data is never exposed by this API.
create extension if not exists pgcrypto;

create table if not exists public.alliance_profiles (
  user_id uuid primary key references auth.users(id) on delete cascade,
  arima_id text not null unique check (arima_id ~ '^AR-[A-Z0-9]{10}$'),
  display_name text not null default 'Оперативник' check (char_length(display_name) between 1 and 60),
  avatar_url text not null default '' check (char_length(avatar_url) <= 500),
  discoverable boolean not null default false,
  allow_friend_requests boolean not null default true,
  allow_support boolean not null default true,
  share_rank boolean not null default false,
  share_progress boolean not null default false,
  share_campaign boolean not null default false,
  share_achievements boolean not null default false,
  share_activity boolean not null default false,
  notifications jsonb not null default '{"friend_requests":true,"support":true,"challenges":true,"operations":true,"squad":true}'::jsonb,
  last_seen_at timestamptz not null default now(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
alter table public.alliance_profiles add column if not exists share_campaign boolean not null default false;
alter table public.alliance_profiles add column if not exists share_achievements boolean not null default false;

create table if not exists public.alliance_friendships (
  user_low uuid not null references auth.users(id) on delete cascade,
  user_high uuid not null references auth.users(id) on delete cascade,
  requested_by uuid not null references auth.users(id) on delete cascade,
  status text not null check (status in ('pending','accepted','blocked')),
  blocked_by uuid references auth.users(id) on delete cascade,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  primary key(user_low,user_high),
  check(user_low < user_high),
  check(requested_by in (user_low,user_high)),
  check((status='blocked')=(blocked_by is not null))
);

create table if not exists public.alliance_messages (
  id uuid primary key default gen_random_uuid(),
  sender_id uuid not null references auth.users(id) on delete cascade,
  recipient_id uuid not null references auth.users(id) on delete cascade,
  body text not null check (char_length(body) between 1 and 240),
  reaction text check (reaction is null or reaction in ('💚','🤝','🔥','✅','⚡')),
  created_at timestamptz not null default now(),
  check(sender_id<>recipient_id)
);

create table if not exists public.alliance_notifications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  kind text not null,
  actor_id uuid references auth.users(id) on delete set null,
  entity_id uuid,
  payload jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  read_at timestamptz
);

create table if not exists public.alliance_challenges (
  id uuid primary key default gen_random_uuid(),
  inviter_id uuid not null references auth.users(id) on delete cascade,
  invitee_id uuid not null references auth.users(id) on delete cascade,
  duration_days integer not null check(duration_days in (7,14)),
  challenge_type text not null check(challenge_type in ('task_completion','consistency','joint_goal')),
  goal jsonb not null default '{}'::jsonb,
  status text not null default 'pending' check(status in ('pending','active','declined','cancelled','completed')),
  starts_at timestamptz,
  ends_at timestamptz,
  winner_id uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  check(inviter_id<>invitee_id)
);

create table if not exists public.alliance_operations (
  id uuid primary key default gen_random_uuid(),
  creator_id uuid not null references auth.users(id) on delete cascade,
  title text not null check(char_length(title) between 1 and 80),
  description text not null default '' check(char_length(description)<=360),
  duration_days integer not null check(duration_days in (7,14)),
  target_tasks integer not null default 1 check(target_tasks between 1 and 100000),
  status text not null default 'active' check(status in ('active','completed','cancelled')),
  starts_at timestamptz not null default now(),
  ends_at timestamptz not null,
  created_at timestamptz not null default now()
);

create table if not exists public.alliance_operation_members (
  operation_id uuid not null references public.alliance_operations(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  status text not null check(status in ('invited','accepted','declined','left')),
  joined_at timestamptz,
  primary key(operation_id,user_id)
);

create table if not exists public.alliance_squads (
  id uuid primary key default gen_random_uuid(),
  name text not null check(char_length(name) between 2 and 48),
  emblem_url text not null default '' check(char_length(emblem_url)<=500),
  description text not null default '' check(char_length(description)<=240),
  leader_id uuid not null references auth.users(id) on delete cascade,
  created_at timestamptz not null default now()
);

create table if not exists public.alliance_squad_members (
  squad_id uuid not null references public.alliance_squads(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  role text not null default 'member' check(role in ('leader','member')),
  status text not null check(status in ('invited','accepted','declined')),
  joined_at timestamptz,
  primary key(squad_id,user_id)
);

create unique index if not exists alliance_one_active_squad_per_user
  on public.alliance_squad_members(user_id) where status='accepted';
create index if not exists alliance_notice_inbox_idx on public.alliance_notifications(user_id,created_at desc);
create index if not exists alliance_message_inbox_idx on public.alliance_messages(recipient_id,created_at desc);
create index if not exists alliance_message_sender_idx on public.alliance_messages(sender_id,created_at desc);
create index if not exists alliance_challenge_people_idx on public.alliance_challenges(inviter_id,invitee_id,status);
create index if not exists alliance_challenge_invitee_idx on public.alliance_challenges(invitee_id,status);
create index if not exists alliance_friend_low_status_idx on public.alliance_friendships(user_low,status);
create index if not exists alliance_friend_high_status_idx on public.alliance_friendships(user_high,status);
create index if not exists alliance_operation_creator_idx on public.alliance_operations(creator_id,status);
create index if not exists alliance_operation_member_user_idx on public.alliance_operation_members(user_id,status,operation_id);
create index if not exists alliance_squad_member_user_idx on public.alliance_squad_members(user_id,status,squad_id);

create table if not exists public.alliance_achievements (
  user_id uuid not null references auth.users(id) on delete cascade,
  code text not null check(code in('FIRST_ALLY','FIRST_SUPPORT','UNITED','RIVAL','SQUAD_MEMBER','BROTHERHOOD')),
  created_at timestamptz not null default now(),
  primary key(user_id,code)
);

alter table public.alliance_profiles enable row level security;
alter table public.alliance_friendships enable row level security;
alter table public.alliance_messages enable row level security;
alter table public.alliance_notifications enable row level security;
alter table public.alliance_challenges enable row level security;
alter table public.alliance_operations enable row level security;
alter table public.alliance_operation_members enable row level security;
alter table public.alliance_squads enable row level security;
alter table public.alliance_squad_members enable row level security;
alter table public.alliance_achievements enable row level security;
revoke all on public.alliance_profiles,public.alliance_friendships,public.alliance_messages,public.alliance_notifications,
  public.alliance_challenges,public.alliance_operations,public.alliance_operation_members,
  public.alliance_squads,public.alliance_squad_members,public.alliance_achievements from anon,authenticated,public;
grant select on public.alliance_profiles,public.alliance_friendships,public.alliance_messages,public.alliance_notifications,
  public.alliance_challenges,public.alliance_operations,public.alliance_operation_members,
  public.alliance_squads,public.alliance_squad_members,public.alliance_achievements to authenticated;
drop policy if exists alliance_profile_self_read on public.alliance_profiles;
create policy alliance_profile_self_read on public.alliance_profiles for select to authenticated using(user_id=(select auth.uid()));
drop policy if exists alliance_friend_self_read on public.alliance_friendships;
create policy alliance_friend_self_read on public.alliance_friendships for select to authenticated using((select auth.uid()) in(user_low,user_high));
drop policy if exists alliance_message_participant_read on public.alliance_messages;
create policy alliance_message_participant_read on public.alliance_messages for select to authenticated using(
  (select auth.uid()) in(sender_id,recipient_id)
  and exists(select 1 from public.alliance_friendships f where f.user_low=least(sender_id,recipient_id) and f.user_high=greatest(sender_id,recipient_id) and f.status='accepted')
);
drop policy if exists alliance_notification_owner_read on public.alliance_notifications;
create policy alliance_notification_owner_read on public.alliance_notifications for select to authenticated using(user_id=(select auth.uid()));
drop policy if exists alliance_challenge_participant_read on public.alliance_challenges;
create policy alliance_challenge_participant_read on public.alliance_challenges for select to authenticated using((select auth.uid()) in(inviter_id,invitee_id));
drop policy if exists alliance_operation_member_read on public.alliance_operations;
create policy alliance_operation_member_read on public.alliance_operations for select to authenticated using(exists(select 1 from public.alliance_operation_members m where m.operation_id=alliance_operations.id and m.user_id=(select auth.uid())));
drop policy if exists alliance_operation_member_link_read on public.alliance_operation_members;
create policy alliance_operation_member_link_read on public.alliance_operation_members for select to authenticated using(user_id=(select auth.uid()));
drop policy if exists alliance_squad_member_read on public.alliance_squads;
create policy alliance_squad_member_read on public.alliance_squads for select to authenticated using(exists(select 1 from public.alliance_squad_members m where m.squad_id=alliance_squads.id and m.user_id=(select auth.uid())));
drop policy if exists alliance_squad_member_link_read on public.alliance_squad_members;
create policy alliance_squad_member_link_read on public.alliance_squad_members for select to authenticated using(user_id=(select auth.uid()));
drop policy if exists alliance_achievement_owner_read on public.alliance_achievements;
create policy alliance_achievement_owner_read on public.alliance_achievements for select to authenticated using(user_id=(select auth.uid()));

create or replace function public.arima_alliance_notification_gate()
returns trigger language plpgsql security definer set search_path=public,pg_temp as $$
declare pref_key text; allowed jsonb;
begin
  pref_key:=case when new.kind in('friend_request','friend_accepted','friend_declined') then 'friend_requests'
    when new.kind='support' then 'support' when new.kind like 'challenge_%' then 'challenges'
    when new.kind like 'operation_%' then 'operations' when new.kind like 'squad_%' then 'squad' else null end;
  if pref_key is null then return new; end if;
  select notifications into allowed from public.alliance_profiles where user_id=new.user_id;
  if allowed ? pref_key and coalesce((allowed->>pref_key)::boolean,true)=false then return null; end if;
  return new;
end $$;
drop trigger if exists alliance_notification_gate on public.alliance_notifications;
create trigger alliance_notification_gate before insert on public.alliance_notifications for each row execute function public.arima_alliance_notification_gate();
revoke all on function public.arima_alliance_notification_gate() from public,anon,authenticated;

do $$ begin
  if exists(select 1 from pg_publication where pubname='supabase_realtime') then
    begin alter publication supabase_realtime add table public.alliance_notifications; exception when duplicate_object then null; end;
  end if;
end $$;

create or replace function public.arima_alliance_count_tasks(p_value jsonb)
returns bigint language plpgsql immutable set search_path=public,pg_temp as $$
declare n bigint:=0; child jsonb; children jsonb;
begin
  if jsonb_typeof(p_value)='array' then
    for child in select value from jsonb_array_elements(p_value) loop n:=n+public.arima_alliance_count_tasks(child); end loop;
  elsif jsonb_typeof(p_value)='object' then
    children:=p_value->'children';
    if p_value ? 'id' and (case when jsonb_typeof(children)='array' then jsonb_array_length(children)=0 else true end) and coalesce((p_value->>'done')::boolean,false) then n:=n+1; end if;
    for child in select value from jsonb_each(p_value) loop n:=n+public.arima_alliance_count_tasks(child); end loop;
  end if;
  return n;
end $$;

create or replace function public.arima_alliance_count_all_tasks(p_value jsonb)
returns bigint language plpgsql immutable set search_path=public,pg_temp as $$
declare n bigint:=0; child jsonb; children jsonb;
begin
  if jsonb_typeof(p_value)='array' then
    for child in select value from jsonb_array_elements(p_value) loop n:=n+public.arima_alliance_count_all_tasks(child); end loop;
  elsif jsonb_typeof(p_value)='object' then
    children:=p_value->'children';
    if p_value ? 'id' and (case when jsonb_typeof(children)='array' then jsonb_array_length(children)=0 else true end) then n:=n+1; end if;
    for child in select value from jsonb_each(p_value) loop n:=n+public.arima_alliance_count_all_tasks(child); end loop;
  end if;
  return n;
end $$;

create or replace function public.arima_alliance_consistency_progress(p_user uuid,p_from timestamptz,p_to timestamptz)
returns bigint language sql stable security definer set search_path=public,pg_temp as $$
  select count(*)::bigint
  from public.user_state us
  cross join lateral jsonb_each(coalesce(us.state->'tasksByDay','{}'::jsonb)) as d(day_key,day_value)
  where us.user_id=p_user
    and d.day_key ~ '^[0-9]{4}-[0-9]{2}-[0-9]{2}$'
    and d.day_key::date >= (p_from at time zone 'utc')::date
    and d.day_key::date <= (p_to at time zone 'utc')::date
    and public.arima_alliance_count_all_tasks(day_value)>0
    and public.arima_alliance_count_tasks(day_value)=public.arima_alliance_count_all_tasks(day_value)
$$;

create or replace function public.arima_alliance_task_progress(p_user uuid,p_from timestamptz,p_to timestamptz)
returns bigint language sql stable security definer set search_path=public,pg_temp as $$
  select coalesce(sum(public.arima_alliance_count_tasks(day_value)),0)::bigint
  from public.user_state us
  cross join lateral jsonb_each(coalesce(us.state->'tasksByDay','{}'::jsonb)) as d(day_key,day_value)
  where us.user_id=p_user
    and d.day_key ~ '^[0-9]{4}-[0-9]{2}-[0-9]{2}$'
    and d.day_key::date >= (p_from at time zone 'utc')::date
    and d.day_key::date <= (p_to at time zone 'utc')::date
$$;

create or replace function public.arima_alliance_command(p_action text,p_payload jsonb default '{}'::jsonb)
returns jsonb language plpgsql security definer set search_path=public,pg_temp as $$
declare
  me uuid:=auth.uid(); target uuid; low_id uuid; high_id uuid; rel public.alliance_friendships%rowtype;
  prof public.alliance_profiles%rowtype; other_prof public.alliance_profiles%rowtype;
  rid uuid; opid uuid; sid uuid; cid uuid; duration integer; start_at timestamptz; end_at timestamptz;
  title_value text; body_value text; v jsonb; ids uuid[]; invite_id uuid; current_members integer; target_task_count integer;
  mine bigint; theirs bigint; winner uuid; row_data record;
begin
  if me is null then raise exception 'authentication required' using errcode='28000'; end if;
  if not exists(select 1 from public.alliance_profiles where user_id=me) then
    insert into public.alliance_profiles(user_id,arima_id,display_name)
    values(me,'AR-'||upper(substr(replace(gen_random_uuid()::text,'-',''),1,10)),'Оперативник')
    on conflict(user_id) do nothing;
  end if;

  if p_action='bootstrap' then
    for row_data in select * from public.alliance_operations where status='active'
      and exists(select 1 from public.alliance_operation_members mine where mine.operation_id=alliance_operations.id and mine.user_id=me)
      for update loop
      select count(*) into current_members from public.alliance_operation_members where operation_id=row_data.id and status='accepted';
      if current_members>0 and (row_data.ends_at<=now() or (
        coalesce((select sum(public.arima_alliance_task_progress(m.user_id,row_data.starts_at,least(row_data.ends_at,now())))
          from public.alliance_operation_members m where m.operation_id=row_data.id and m.status='accepted'),0)>=row_data.target_tasks
        and not exists(select 1 from public.alliance_operation_members m where m.operation_id=row_data.id and m.status='accepted'
          and public.arima_alliance_task_progress(m.user_id,row_data.starts_at,least(row_data.ends_at,now()))=0)
      )) then
        update public.alliance_operations set status='completed' where id=row_data.id and status='active';
        for invite_id in select user_id from public.alliance_operation_members where operation_id=row_data.id and status='accepted' loop
          insert into public.alliance_achievements(user_id,code) values(invite_id,'UNITED') on conflict do nothing;
          if (select count(*) from public.alliance_operation_members m join public.alliance_operations o on o.id=m.operation_id
              where m.user_id=invite_id and m.status='accepted' and o.status='completed')>=3 then
            insert into public.alliance_achievements(user_id,code) values(invite_id,'BROTHERHOOD') on conflict do nothing;
          end if;
          insert into public.alliance_notifications(user_id,kind,actor_id,entity_id) values(invite_id,'operation_completed',row_data.creator_id,row_data.id);
        end loop;
      end if;
    end loop;
    for row_data in select * from public.alliance_challenges where status='active' and ends_at<=now()
      and me in(inviter_id,invitee_id) for update loop
      if row_data.challenge_type='consistency' then
        mine:=public.arima_alliance_consistency_progress(row_data.inviter_id,row_data.starts_at,row_data.ends_at);
        theirs:=public.arima_alliance_consistency_progress(row_data.invitee_id,row_data.starts_at,row_data.ends_at);
      else
        mine:=public.arima_alliance_task_progress(row_data.inviter_id,row_data.starts_at,row_data.ends_at);
        theirs:=public.arima_alliance_task_progress(row_data.invitee_id,row_data.starts_at,row_data.ends_at);
      end if;
      winner:=case when mine>theirs then row_data.inviter_id when theirs>mine then row_data.invitee_id else null end;
      update public.alliance_challenges set status='completed',winner_id=winner where id=row_data.id and status='active';
      if winner is not null then insert into public.alliance_achievements(user_id,code) values(winner,'RIVAL') on conflict do nothing; end if;
      insert into public.alliance_notifications(user_id,kind,actor_id,entity_id) values
        (row_data.inviter_id,'challenge_completed',winner,row_data.id),(row_data.invitee_id,'challenge_completed',winner,row_data.id);
    end loop;
    update public.alliance_profiles set last_seen_at=now(),updated_at=now()
      where user_id=me and last_seen_at<now()-interval '1 minute';
    select * into prof from public.alliance_profiles where user_id=me;
    return jsonb_build_object(
      'profile',to_jsonb(prof),
      'friends',coalesce((select jsonb_agg(public.arima_alliance_profile_card(case when f.user_low=me then f.user_high else f.user_low end,me) order by p.display_name)
        from public.alliance_friendships f join public.alliance_profiles p on p.user_id=case when f.user_low=me then f.user_high else f.user_low end
        where me in(f.user_low,f.user_high) and f.status='accepted'), '[]'::jsonb),
      'requests',coalesce((select jsonb_agg(jsonb_build_object('id',f.user_low::text||':'||f.user_high::text,'from',f.requested_by,'profile',public.arima_alliance_profile_card(f.requested_by,me),'created_at',f.created_at))
        from public.alliance_friendships f where me in(f.user_low,f.user_high) and f.status='pending' and f.requested_by<>me),'[]'::jsonb),
      'sent',coalesce((select jsonb_agg(jsonb_build_object('id',f.user_low::text||':'||f.user_high::text,'to',case when f.user_low=me then f.user_high else f.user_low end,'profile',public.arima_alliance_profile_card(case when f.user_low=me then f.user_high else f.user_low end,me),'created_at',f.created_at))
        from public.alliance_friendships f where me in(f.user_low,f.user_high) and f.status='pending' and f.requested_by=me),'[]'::jsonb),
      'messages',coalesce((select jsonb_agg(to_jsonb(m)||jsonb_build_object('sender',public.arima_alliance_profile_card(m.sender_id,me),'recipient',public.arima_alliance_profile_card(m.recipient_id,me)) order by m.created_at desc)
        from (select * from public.alliance_messages m where me in(m.sender_id,m.recipient_id)
          and exists(select 1 from public.alliance_friendships f where f.user_low=least(m.sender_id,m.recipient_id) and f.user_high=greatest(m.sender_id,m.recipient_id) and f.status='accepted')
          order by m.created_at desc limit 60) m),'[]'::jsonb),
      'challenges',coalesce((select jsonb_agg(to_jsonb(c)||jsonb_build_object('opponent',public.arima_alliance_profile_card(case when c.inviter_id=me then c.invitee_id else c.inviter_id end,me),
          'mine',case when c.starts_at is null then 0 when c.challenge_type='consistency' then public.arima_alliance_consistency_progress(me,c.starts_at,least(coalesce(c.ends_at,now()),now())) else public.arima_alliance_task_progress(me,c.starts_at,least(coalesce(c.ends_at,now()),now())) end,
          'theirs',case when c.starts_at is null then 0 when c.challenge_type='consistency' then public.arima_alliance_consistency_progress(case when c.inviter_id=me then c.invitee_id else c.inviter_id end,c.starts_at,least(coalesce(c.ends_at,now()),now())) else public.arima_alliance_task_progress(case when c.inviter_id=me then c.invitee_id else c.inviter_id end,c.starts_at,least(coalesce(c.ends_at,now()),now())) end)
        order by c.created_at desc) from public.alliance_challenges c where me in(c.inviter_id,c.invitee_id)),'[]'::jsonb),
      'operations',coalesce((select jsonb_agg(to_jsonb(o)||jsonb_build_object('members',coalesce((select jsonb_agg(jsonb_build_object('status',m.status,'profile',public.arima_alliance_profile_card(m.user_id,me),'tasks',case when m.status='accepted' then public.arima_alliance_task_progress(m.user_id,o.starts_at,least(o.ends_at,now())) else 0 end)) from public.alliance_operation_members m where m.operation_id=o.id),'[]'::jsonb)) order by o.created_at desc)
        from public.alliance_operations o where exists(select 1 from public.alliance_operation_members m where m.operation_id=o.id and m.user_id=me)),'[]'::jsonb),
      'squad_invites',coalesce((select jsonb_agg(jsonb_build_object('squad_id',m.squad_id,'squad',to_jsonb(s),'created_at',s.created_at)) from public.alliance_squad_members m join public.alliance_squads s on s.id=m.squad_id where m.user_id=me and m.status='invited'),'[]'::jsonb),
      'squad',(select jsonb_build_object('squad',to_jsonb(s),'members',coalesce((select jsonb_agg(jsonb_build_object('role',m.role,'profile',public.arima_alliance_profile_card(m.user_id,me)) order by m.role desc,p.display_name) from public.alliance_squad_members m join public.alliance_profiles p on p.user_id=m.user_id where m.squad_id=s.id and m.status='accepted'),'[]'::jsonb))
        from public.alliance_squad_members mine join public.alliance_squads s on s.id=mine.squad_id where mine.user_id=me and mine.status='accepted' limit 1),
      'notifications',coalesce((select jsonb_agg(to_jsonb(n)||jsonb_build_object('actor',public.arima_alliance_profile_card(n.actor_id,me)) order by n.created_at desc)
        from (select * from public.alliance_notifications n where n.user_id=me and n.kind not in('search','outgoing_request') order by n.created_at desc limit 40) n),'[]'::jsonb),
      'achievements',coalesce((select jsonb_agg(jsonb_build_object('code',a.code,'awarded_at',a.created_at) order by a.created_at) from public.alliance_achievements a where a.user_id=me),'[]'::jsonb)
    );
  end if;

  if p_action='profile_save' then
    title_value:=left(trim(coalesce(p_payload->>'display_name','Оперативник')),60);
    if title_value='' then title_value:='Оперативник'; end if;
    update public.alliance_profiles set
      display_name=title_value,
      avatar_url=case when coalesce(p_payload->>'avatar_url','') ~ '^https://[^[:space:]]+$' then left(p_payload->>'avatar_url',500) else '' end,
      discoverable=coalesce((p_payload->>'discoverable')::boolean,false),
      allow_friend_requests=coalesce((p_payload->>'allow_friend_requests')::boolean,true),
      allow_support=coalesce((p_payload->>'allow_support')::boolean,true),
      share_rank=coalesce((p_payload->>'share_rank')::boolean,false),
      share_progress=coalesce((p_payload->>'share_progress')::boolean,false),
      share_campaign=coalesce((p_payload->>'share_campaign')::boolean,false),
      share_achievements=coalesce((p_payload->>'share_achievements')::boolean,false),
      share_activity=coalesce((p_payload->>'share_activity')::boolean,false),
      notifications=coalesce(p_payload->'notifications',notifications),updated_at=now()
      where user_id=me returning * into prof;
    return jsonb_build_object('profile',to_jsonb(prof));
  end if;

  if p_action='profile_search' then
    title_value:=upper(regexp_replace(coalesce(p_payload->>'arima_id',''),'[[:space:]]','','g'));
    if title_value !~ '^AR-[A-Z0-9]{10}$' then raise exception 'Укажи ARIMA ID целиком.'; end if;
    if (select count(*) from public.alliance_notifications where user_id=me and kind='search' and created_at>now()-interval '1 hour')>=40 then raise exception 'Слишком много поисков. Попробуй позже.'; end if;
    insert into public.alliance_notifications(user_id,kind,payload) values(me,'search','{}'::jsonb);
    select * into other_prof from public.alliance_profiles where arima_id=title_value and discoverable=true;
    if not found or other_prof.user_id=me then return jsonb_build_object('profile',null); end if;
    if exists(select 1 from public.alliance_friendships f where me in(f.user_low,f.user_high) and other_prof.user_id in(f.user_low,f.user_high) and f.status='blocked') then return jsonb_build_object('profile',null); end if;
    return jsonb_build_object('profile',public.arima_alliance_profile_card(other_prof.user_id,me));
  end if;

  if p_action in('friend_request','friend_accept','friend_decline','friend_cancel','friend_remove','block','unblock') then
    target:=case when p_payload ? 'user_id' then (p_payload->>'user_id')::uuid else null end;
    if p_action='friend_request' then
      select user_id into target from public.alliance_profiles where arima_id=upper(regexp_replace(coalesce(p_payload->>'arima_id',''),'[[:space:]]','','g')) and user_id<>me and discoverable and allow_friend_requests;
      if target is null then raise exception 'По этому ARIMA ID нельзя отправить заявку.'; end if;
      if (select count(*) from public.alliance_notifications where user_id=me and kind='outgoing_request' and created_at>now()-interval '1 day')>=20 then raise exception 'Достигнут дневной лимит заявок.'; end if;
      low_id:=least(me,target);high_id:=greatest(me,target);
      if exists(select 1 from public.alliance_friendships where user_low=low_id and user_high=high_id and status='blocked') then raise exception 'Связь недоступна.'; end if;
      insert into public.alliance_friendships(user_low,user_high,requested_by,status) values(low_id,high_id,me,'pending') on conflict(user_low,user_high) do nothing;
      if not found then raise exception 'Заявка или связь уже существует.'; end if;
      insert into public.alliance_notifications(user_id,kind) values(me,'outgoing_request');
      insert into public.alliance_notifications(user_id,kind,actor_id) values(target,'friend_request',me);
      return jsonb_build_object('ok',true);
    elsif p_action='friend_accept' or p_action='friend_decline' then
      low_id:=least(me,target);high_id:=greatest(me,target);
      select * into rel from public.alliance_friendships where user_low=low_id and user_high=high_id and status='pending' and requested_by=target for update;
      if not found then raise exception 'Заявка уже обработана.'; end if;
      if p_action='friend_accept' then update public.alliance_friendships set status='accepted',updated_at=now() where user_low=low_id and user_high=high_id;
        insert into public.alliance_notifications(user_id,kind,actor_id) values(target,'friend_accepted',me);
        insert into public.alliance_achievements(user_id,code) values(me,'FIRST_ALLY') on conflict do nothing;
        insert into public.alliance_achievements(user_id,code) values(target,'FIRST_ALLY') on conflict do nothing;
      else delete from public.alliance_friendships where user_low=low_id and user_high=high_id;
        insert into public.alliance_notifications(user_id,kind,actor_id) values(target,'friend_declined',me); end if;
      return jsonb_build_object('ok',true);
    elsif p_action='friend_cancel' or p_action='friend_remove' then
      low_id:=least(me,target);high_id:=greatest(me,target);
      delete from public.alliance_friendships where user_low=low_id and user_high=high_id and requested_by=me and ((p_action='friend_cancel' and status='pending') or (p_action='friend_remove' and status='accepted'));
      if not found and p_action='friend_remove' then delete from public.alliance_friendships where user_low=low_id and user_high=high_id and status='accepted'; end if;
      return jsonb_build_object('ok',true);
    elsif p_action='block' then
      if target is null or target=me then raise exception 'Нельзя заблокировать этот профиль.'; end if;
      low_id:=least(me,target);high_id:=greatest(me,target);
      insert into public.alliance_friendships(user_low,user_high,requested_by,status,blocked_by) values(low_id,high_id,me,'blocked',me)
        on conflict(user_low,user_high) do update set status='blocked',blocked_by=me,updated_at=now();
      return jsonb_build_object('ok',true);
    else
      delete from public.alliance_friendships where status='blocked' and blocked_by=me and (user_low=me and user_high=target or user_high=me and user_low=target);
      return jsonb_build_object('ok',true);
    end if;
  end if;

  if p_action='support_send' then
    target:=(p_payload->>'user_id')::uuid;body_value:=left(trim(coalesce(p_payload->>'body','')),240);
    if target=me or body_value='' or not exists(select 1 from public.alliance_friendships where user_low=least(me,target) and user_high=greatest(me,target) and status='accepted') then raise exception 'Поддержку можно отправлять только союзнику.'; end if;
    if not exists(select 1 from public.alliance_profiles where user_id=target and allow_support) then raise exception 'Пользователь отключил сообщения поддержки.'; end if;
    if (select count(*) from public.alliance_messages where sender_id=me and created_at>now()-interval '1 hour')>=8 then raise exception 'Лимит поддержки: 8 сообщений в час.'; end if;
    insert into public.alliance_messages(sender_id,recipient_id,body) values(me,target,body_value) returning id into rid;
    insert into public.alliance_notifications(user_id,kind,actor_id,entity_id) values(target,'support',me,rid);
    insert into public.alliance_achievements(user_id,code) values(me,'FIRST_SUPPORT') on conflict do nothing;
    return jsonb_build_object('ok',true,'id',rid);
  end if;
  if p_action='support_react' then
    update public.alliance_messages set reaction=p_payload->>'reaction' where id=(p_payload->>'message_id')::uuid and recipient_id=me and p_payload->>'reaction' in('💚','🤝','🔥','✅','⚡')
      and exists(select 1 from public.alliance_friendships f where f.user_low=least(sender_id,recipient_id) and f.user_high=greatest(sender_id,recipient_id) and f.status='accepted');
    if not found then raise exception 'Сообщение не найдено.'; end if;
    return jsonb_build_object('ok',true);
  end if;
  if p_action='notification_read' then
    update public.alliance_notifications set read_at=now() where id=(p_payload->>'id')::uuid and user_id=me;
    return jsonb_build_object('ok',true);
  end if;

  if p_action='challenge_create' then
    target:=(p_payload->>'user_id')::uuid;duration:=(p_payload->>'duration_days')::integer;title_value:=p_payload->>'challenge_type';
    if target=me or duration not in(7,14) or title_value not in('task_completion','consistency','joint_goal') then raise exception 'Параметры вызова некорректны.'; end if;
    if not exists(select 1 from public.alliance_friendships where user_low=least(me,target) and user_high=greatest(me,target) and status='accepted') then raise exception 'Вызов доступен только союзнику.'; end if;
    if (select count(*) from public.alliance_challenges where inviter_id=me and created_at>now()-interval '1 day')>=10 then raise exception 'Лимит вызовов на сегодня достигнут.'; end if;
    insert into public.alliance_challenges(inviter_id,invitee_id,duration_days,challenge_type,goal) values(me,target,duration,title_value,jsonb_build_object('description',left(coalesce(p_payload->>'goal','Общий прогресс по выполненным задачам'),180))) returning id into cid;
    insert into public.alliance_notifications(user_id,kind,actor_id,entity_id) values(target,'challenge_invite',me,cid);
    return jsonb_build_object('ok',true,'id',cid);
  end if;
  if p_action in('challenge_accept','challenge_decline','challenge_cancel') then
    select * into row_data from public.alliance_challenges where id=(p_payload->>'id')::uuid for update;
    if not found or me not in(row_data.inviter_id,row_data.invitee_id) then raise exception 'Вызов не найден.'; end if;
    if p_action='challenge_accept' and row_data.invitee_id=me and row_data.status='pending' then
      start_at:=now();end_at:=start_at+make_interval(days=>row_data.duration_days);
      update public.alliance_challenges set status='active',starts_at=start_at,ends_at=end_at where id=row_data.id;
      insert into public.alliance_notifications(user_id,kind,actor_id,entity_id) values(row_data.inviter_id,'challenge_accepted',me,row_data.id);
    elsif p_action='challenge_decline' and row_data.invitee_id=me and row_data.status='pending' then
      update public.alliance_challenges set status='declined' where id=row_data.id;
      insert into public.alliance_notifications(user_id,kind,actor_id,entity_id) values(row_data.inviter_id,'challenge_declined',me,row_data.id);
    elsif p_action='challenge_cancel' and row_data.inviter_id=me and row_data.status='pending' then
      update public.alliance_challenges set status='cancelled' where id=row_data.id;
    else raise exception 'Это действие сейчас недоступно.'; end if;
    return jsonb_build_object('ok',true);
  end if;

  if p_action='operation_create' then
    duration:=(p_payload->>'duration_days')::integer;title_value:=left(trim(coalesce(p_payload->>'title','')),80);body_value:=left(trim(coalesce(p_payload->>'description','')),360);target_task_count:=least(100000,greatest(1,coalesce((p_payload->>'target_tasks')::integer,1)));
    if title_value='' or duration not in(7,14) then raise exception 'Укажи название и срок 7 или 14 дней.'; end if;
    ids:=array(select distinct value::uuid from jsonb_array_elements_text(coalesce(p_payload->'invite_ids','[]'::jsonb)));
    if cardinality(ids)>9 then raise exception 'В одной операции максимум 10 участников.'; end if;
    if exists(select 1 from unnest(ids) x where x=me or not exists(select 1 from public.alliance_friendships where user_low=least(me,x) and user_high=greatest(me,x) and status='accepted')) then raise exception 'Приглашать можно только союзников.'; end if;
    insert into public.alliance_operations(creator_id,title,description,duration_days,target_tasks,ends_at) values(me,title_value,body_value,duration,target_task_count,now()+make_interval(days=>duration)) returning id into opid;
    insert into public.alliance_operation_members(operation_id,user_id,status,joined_at) values(opid,me,'accepted',now());
    foreach invite_id in array ids loop
      insert into public.alliance_operation_members(operation_id,user_id,status) values(opid,invite_id,'invited');
      insert into public.alliance_notifications(user_id,kind,actor_id,entity_id) values(invite_id,'operation_invite',me,opid);
    end loop;
    return jsonb_build_object('ok',true,'id',opid);
  end if;
  if p_action in('operation_accept','operation_decline','operation_leave') then
    opid:=(p_payload->>'id')::uuid;
    if p_action='operation_accept' then
      select * into row_data from public.alliance_operations where id=opid for update;
      if not found or row_data.status<>'active' or row_data.ends_at<=now() then raise exception 'Операция уже завершена или недоступна.'; end if;
      select count(*) into current_members from public.alliance_operation_members where operation_id=opid and status='accepted';
      if current_members>=10 then raise exception 'В операции уже 10 участников.'; end if;
      update public.alliance_operation_members set status='accepted',joined_at=now() where operation_id=opid and user_id=me and status='invited';
      if not found then raise exception 'Приглашение не найдено.'; end if;
    elsif p_action='operation_decline' then update public.alliance_operation_members set status='declined' where operation_id=opid and user_id=me and status='invited';
    else update public.alliance_operation_members set status='left' where operation_id=opid and user_id=me and status='accepted'; end if;
    return jsonb_build_object('ok',true);
  end if;

  if p_action='squad_create' then
    title_value:=left(trim(coalesce(p_payload->>'name','')),48);body_value:=left(trim(coalesce(p_payload->>'description','')),240);
    if char_length(title_value)<2 then raise exception 'Название отряда должно содержать хотя бы два символа.'; end if;
    if exists(select 1 from public.alliance_squad_members where user_id=me and status='accepted') then raise exception 'Сначала выйди из текущего отряда.'; end if;
    insert into public.alliance_squads(name,description,emblem_url,leader_id) values(title_value,body_value,left(coalesce(p_payload->>'emblem_url',''),500),me) returning id into sid;
    insert into public.alliance_squad_members(squad_id,user_id,role,status,joined_at) values(sid,me,'leader','accepted',now());
    return jsonb_build_object('ok',true,'id',sid);
  end if;
  if p_action='squad_invite' then
    sid:=(p_payload->>'squad_id')::uuid;target:=(p_payload->>'user_id')::uuid;
    if not exists(select 1 from public.alliance_squad_members where squad_id=sid and user_id=me and role='leader' and status='accepted') then raise exception 'Приглашать может лидер отряда.'; end if;
    if not exists(select 1 from public.alliance_friendships where user_low=least(me,target) and user_high=greatest(me,target) and status='accepted') then raise exception 'Приглашать можно только союзника.'; end if;
    select count(*) into current_members from public.alliance_squad_members where squad_id=sid and status in('accepted','invited');
    if current_members>=10 then raise exception 'В отряде максимум 10 участников.'; end if;
    insert into public.alliance_squad_members(squad_id,user_id,role,status) values(sid,target,'member','invited') on conflict(squad_id,user_id) do update set status='invited';
    insert into public.alliance_notifications(user_id,kind,actor_id,entity_id) values(target,'squad_invite',me,sid);
    return jsonb_build_object('ok',true);
  end if;
  if p_action in('squad_accept','squad_decline','squad_leave','squad_delete','squad_set_leader') then
    sid:=(p_payload->>'squad_id')::uuid;
    if p_action='squad_accept' then
      if exists(select 1 from public.alliance_squad_members where user_id=me and status='accepted') then raise exception 'Ты уже состоишь в отряде.'; end if;
      update public.alliance_squad_members set status='accepted',joined_at=now() where squad_id=sid and user_id=me and status='invited';
      if not found then raise exception 'Приглашение не найдено.'; end if;
      insert into public.alliance_achievements(user_id,code) values(me,'SQUAD_MEMBER') on conflict do nothing;
    elsif p_action='squad_decline' then update public.alliance_squad_members set status='declined' where squad_id=sid and user_id=me and status='invited';
    elsif p_action='squad_leave' then
      if not exists(select 1 from public.alliance_squad_members where squad_id=sid and user_id=me and status='accepted') then raise exception 'Ты не участник этого отряда.'; end if;
      if exists(select 1 from public.alliance_squad_members where squad_id=sid and user_id=me and role='leader' and status='accepted') then
        select user_id into target from public.alliance_squad_members where squad_id=sid and user_id<>me and status='accepted' order by joined_at limit 1;
        if target is null then delete from public.alliance_squads where id=sid;return jsonb_build_object('ok',true);end if;
        update public.alliance_squad_members set role=case when user_id=target then 'leader' else role end where squad_id=sid and user_id in(me,target);
        update public.alliance_squads set leader_id=target where id=sid;
      end if;
      delete from public.alliance_squad_members where squad_id=sid and user_id=me;
    elsif p_action='squad_delete' then
      delete from public.alliance_squads where id=sid and leader_id=me;
      if not found then raise exception 'Удалить отряд может только его лидер.'; end if;
    else
      target:=(p_payload->>'user_id')::uuid;
      if not exists(select 1 from public.alliance_squad_members where squad_id=sid and user_id=me and role='leader' and status='accepted') then raise exception 'Передавать лидерство может только лидер.'; end if;
      update public.alliance_squad_members set role=case when user_id=target then 'leader' else 'member' end where squad_id=sid and user_id in(me,target) and status='accepted';
      if not exists(select 1 from public.alliance_squad_members where squad_id=sid and user_id=target and role='leader') then raise exception 'Новый лидер не участник отряда.'; end if;
      update public.alliance_squads set leader_id=target where id=sid;
    end if;
    return jsonb_build_object('ok',true);
  end if;

  if p_action='account_delete_social' then
    delete from public.alliance_friendships where user_low=me or user_high=me;
    delete from public.alliance_messages where sender_id=me or recipient_id=me;
    delete from public.alliance_notifications where user_id=me or actor_id=me;
    delete from public.alliance_challenges where inviter_id=me or invitee_id=me;
    delete from public.alliance_operation_members where user_id=me;
    delete from public.alliance_operations where creator_id=me;
    delete from public.alliance_squad_members where user_id=me;
    delete from public.alliance_squads where leader_id=me;
    delete from public.alliance_achievements where user_id=me;
    delete from public.alliance_profiles where user_id=me;
    return jsonb_build_object('ok',true);
  end if;

  raise exception 'Unknown ARIMA ALLIANCE action.';
end $$;

create or replace function public.arima_alliance_profile_card(p_target uuid,p_viewer uuid)
returns jsonb language plpgsql stable security definer set search_path=public,pg_temp as $$
declare p public.alliance_profiles%rowtype; friends boolean; s jsonb; rank_name text; progress bigint;
begin
  if p_target is null then return null; end if;
  select * into p from public.alliance_profiles where user_id=p_target;
  if not found then return null; end if;
  select exists(select 1 from public.alliance_friendships f where f.status='accepted' and f.user_low=least(p_target,p_viewer) and f.user_high=greatest(p_target,p_viewer)) into friends;
  select state into s from public.user_state where user_id=p_target;
  if friends and p.share_rank then
    select coalesce(r->>'fullName',r->>'name') into rank_name from jsonb_array_elements(coalesce(s->'ranks','[]'::jsonb)) r
      where r->>'id'=s->'v54'->>'equippedRankId' limit 1;
  end if;
  if friends and p.share_progress then progress:=public.arima_alliance_task_progress(p_target,now()-interval '3650 days',now()); end if;
  return jsonb_build_object('user_id',p.user_id,'arima_id',p.arima_id,'display_name',p.display_name,
    'avatar_url',p.avatar_url,'current_rank',rank_name,'completed_tasks',progress,
    'campaign',case when friends and p.share_campaign then left(coalesce(s->'v54'->>'campaignTitle',''),80) else null end,
    'achievement_codes',case when friends and p.share_achievements then coalesce((select jsonb_agg(a.code order by a.created_at) from public.alliance_achievements a where a.user_id=p_target),'[]'::jsonb) else null end,
    'online',case when friends and p.share_activity then p.last_seen_at>now()-interval '5 minutes' else null end,
    'share_rank',friends and p.share_rank,'share_progress',friends and p.share_progress,
    'share_campaign',friends and p.share_campaign,'share_achievements',friends and p.share_achievements,
    'share_activity',friends and p.share_activity);
end $$;

revoke all on function public.arima_alliance_count_tasks(jsonb) from public,anon,authenticated;
revoke all on function public.arima_alliance_count_all_tasks(jsonb) from public,anon,authenticated;
revoke all on function public.arima_alliance_task_progress(uuid,timestamptz,timestamptz) from public,anon,authenticated;
revoke all on function public.arima_alliance_consistency_progress(uuid,timestamptz,timestamptz) from public,anon,authenticated;
revoke all on function public.arima_alliance_profile_card(uuid,uuid) from public,anon,authenticated;
grant execute on function public.arima_alliance_command(text,jsonb) to authenticated;
revoke all on function public.arima_alliance_command(text,jsonb) from public,anon;

comment on function public.arima_alliance_command(text,jsonb) is 'Authenticated ARIMA ALLIANCE RPC. All IDs, permissions, privacy filters, and challenge metrics are checked server-side.';
