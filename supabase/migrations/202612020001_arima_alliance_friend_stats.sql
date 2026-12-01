-- ARIMA ALLIANCE friend statistics and privacy-filtered journey fields.
-- New fields use alliance_profiles.notifications->alliance_privacy so no destructive schema change is needed.
create or replace function public.arima_alliance_profile_card(p_target uuid,p_viewer uuid)
returns jsonb language plpgsql stable security definer set search_path=public,pg_temp as $$
declare
  p public.alliance_profiles%rowtype;
  friends boolean;
  s jsonb;
  rank_name text;
  progress bigint;
  clean_days integer;
  share_clean_days boolean:=false;
  share_habits boolean:=false;
  habit_names jsonb:='[]'::jsonb;
  privacy jsonb:='{}'::jsonb;
begin
  if p_target is null then return null; end if;
  select * into p from public.alliance_profiles where user_id=p_target;
  if not found then return null; end if;
  select exists(select 1 from public.alliance_friendships f where f.status='accepted' and f.user_low=least(p_target,p_viewer) and f.user_high=greatest(p_target,p_viewer)) into friends;
  select state into s from public.user_state where user_id=p_target;
  privacy:=coalesce(p.notifications->'alliance_privacy','{}'::jsonb);
  share_clean_days:=friends and coalesce((privacy->>'share_clean_days')::boolean,false);
  share_habits:=friends and coalesce((privacy->>'share_habits')::boolean,false);
  if friends and p.share_rank then
    select coalesce(r->>'fullName',r->>'name') into rank_name from jsonb_array_elements(coalesce(s->'ranks','[]'::jsonb)) r
      where r->>'id'=s->'v54'->>'equippedRankId' limit 1;
  end if;
  if friends and p.share_progress then progress:=public.arima_alliance_task_progress(p_target,now()-interval '3650 days',now()); end if;
  if share_clean_days and coalesce(s->'v54'->>'currentCleanDays','') ~ '^[0-9]{1,7}$' then
    clean_days:=(s->'v54'->>'currentCleanDays')::integer;
  end if;
  if share_habits then
    select coalesce(jsonb_agg(left(trim(h.value->>'title'),80) order by h.ordinality),'[]'::jsonb) into habit_names
    from jsonb_array_elements(case when jsonb_typeof(s->'habits')='array' then s->'habits' else '[]'::jsonb end) with ordinality as h(value,ordinality)
    where nullif(trim(h.value->>'title'),'') is not null;
  end if;
  return jsonb_build_object('user_id',p.user_id,'arima_id',p.arima_id,'display_name',p.display_name,
    'avatar_url',p.avatar_url,'current_rank',rank_name,'completed_tasks',progress,'clean_days',clean_days,
    'abstinence_habits',case when share_habits then habit_names else null end,
    'share_clean_days',share_clean_days,'share_habits',share_habits,
    'campaign',case when friends and p.share_campaign then left(coalesce(s->'v54'->>'campaignTitle',''),80) else null end,
    'achievement_codes',case when friends and p.share_achievements then coalesce((select jsonb_agg(a.code order by a.created_at) from public.alliance_achievements a where a.user_id=p_target),'[]'::jsonb) else null end,
    'online',case when friends and p.share_activity then p.last_seen_at>now()-interval '5 minutes' else null end,
    'share_rank',friends and p.share_rank,'share_progress',friends and p.share_progress,
    'share_campaign',friends and p.share_campaign,'share_achievements',friends and p.share_achievements,
    'share_activity',friends and p.share_activity);
end $$;
revoke all on function public.arima_alliance_profile_card(uuid,uuid) from public,anon,authenticated;
