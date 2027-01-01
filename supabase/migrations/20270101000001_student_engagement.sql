-- ---------------------------------------------------------------------------
-- Student engagement: smart student cards, XP/levels, badges, streaks,
-- and HOD/Dean recognition badges.
-- ---------------------------------------------------------------------------

-- ---------------------------------------------------------------------------
-- Badge catalog (auto-earned + admin-awarded)
-- ---------------------------------------------------------------------------
create table if not exists public.badges (
  code text primary key,
  name text not null,
  description text not null default '',
  icon text not null default '🏅',
  kind text not null check (kind in ('auto', 'admin')),
  tier text not null default 'bronze' check (tier in ('bronze', 'silver', 'gold', 'platinum')),
  criteria text not null default '',
  sort_order int not null default 0
);

insert into public.badges (code, name, description, icon, kind, tier, criteria, sort_order)
values
  ('profile_starter', 'Profile Starter', 'Filled in branch, semester and roll number.', '🌱', 'auto', 'bronze', 'Complete your basic profile details', 10),
  ('goal_setter', 'Goal Setter', 'Added an about / goal to the student card.', '🎯', 'auto', 'bronze', 'Add your about / goal', 15),
  ('skill_explorer', 'Skill Explorer', 'Listed 5 or more skills.', '🧠', 'auto', 'silver', 'Add 5 skills', 20),
  ('project_builder', 'Project Builder', 'Added 2 or more projects.', '🛠️', 'auto', 'silver', 'Add 2 projects', 30),
  ('certified', 'Certified', 'Added a certification.', '📜', 'auto', 'bronze', 'Add 1 certification', 40),
  ('roadmap_starter', 'Roadmap Starter', 'Completed the first roadmap item.', '🚀', 'auto', 'bronze', 'Mark a roadmap item done', 50),
  ('roadmap_finisher', 'Roadmap Finisher', 'Finished every item in a published roadmap.', '🏁', 'auto', 'gold', 'Complete a published roadmap', 60),
  ('seven_day_momentum', '7-Day Momentum', 'Kept a meaningful-action streak for 7 days.', '🔥', 'auto', 'gold', 'Reach a 7-day streak', 70),
  ('hod_pick', 'HOD Pick', 'Recognised by the HOD for standout work.', '🎖️', 'admin', 'gold', 'Awarded by HOD', 110),
  ('deans_list', 'Dean''s List', 'Recognised by the Dean for excellence.', '👑', 'admin', 'platinum', 'Awarded by Dean', 120),
  ('top_project', 'Top Project', 'Project recognised by the department.', '💡', 'admin', 'gold', 'Awarded by HOD/Dean', 130),
  ('class_contributor', 'Class Contributor', 'Helped classmates and contributed to the department.', '🤝', 'admin', 'silver', 'Awarded by HOD/Dean', 140),
  ('interview_ready', 'Interview Ready', 'Ready for internships and placements.', '🎤', 'admin', 'platinum', 'Awarded by HOD/Dean', 150)
on conflict (code) do update set
  name = excluded.name,
  description = excluded.description,
  icon = excluded.icon,
  kind = excluded.kind,
  tier = excluded.tier,
  criteria = excluded.criteria,
  sort_order = excluded.sort_order;

-- ---------------------------------------------------------------------------
-- Earned badges and daily streak state
-- ---------------------------------------------------------------------------
create table if not exists public.student_badges (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  badge_code text not null references public.badges (code) on delete cascade,
  awarded_at timestamptz not null default now(),
  awarded_by uuid references auth.users (id) on delete set null,
  source text not null default 'auto' check (source in ('auto', 'admin')),
  unique (user_id, badge_code)
);

create index if not exists student_badges_user_idx on public.student_badges (user_id);

create table if not exists public.student_streaks (
  user_id uuid primary key references auth.users (id) on delete cascade,
  current_streak int not null default 0 check (current_streak >= 0),
  longest_streak int not null default 0 check (longest_streak >= 0),
  last_active_date date,
  updated_at timestamptz not null default now()
);

-- ---------------------------------------------------------------------------
-- Auto-award badges from current student state
-- ---------------------------------------------------------------------------
create or replace function public.refresh_student_badges(p_user uuid, p_notify boolean default true)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_record public.student_records;
  v_has_record boolean := false;
  v_skills int := 0;
  v_projects int := 0;
  v_certs int := 0;
  v_roadmap_done int := 0;
  v_finisher boolean := false;
  v_longest int := 0;
  v_earned text[] := array[]::text[];
  v_code text;
  v_new_code text;
  v_badge_name text;
  v_new_names text[] := array[]::text[];
begin
  select * into v_record from public.student_records sr where sr.user_id = p_user;
  v_has_record := found;

  if v_has_record then
    v_skills := jsonb_array_length(coalesce(v_record.skills, '[]'::jsonb));
    v_projects := jsonb_array_length(coalesce(v_record.projects, '[]'::jsonb));
    v_certs := jsonb_array_length(coalesce(v_record.certifications, '[]'::jsonb));
  end if;

  select count(*) into v_roadmap_done
  from public.roadmap_progress rp
  where rp.user_id = p_user
    and rp.status = 'done';

  select greatest(coalesce(st.longest_streak, 0), coalesce(st.current_streak, 0))
  into v_longest
  from public.student_streaks st
  where st.user_id = p_user;
  v_longest := coalesce(v_longest, 0);

  select exists (
    select 1
    from public.roadmaps r
    join public.roadmap_items ri on ri.roadmap_id = r.id
    join public.workspace_members wm on wm.workspace_id = r.workspace_id
      and wm.user_id = p_user
      and wm.status = 'approved'
      and wm.role = 'student'
    where r.published = true
    group by r.id
    having count(ri.id) > 0
      and count(ri.id) = count(ri.id) filter (
        where exists (
          select 1
          from public.roadmap_progress rp
          where rp.user_id = p_user
            and rp.item_id = ri.id
            and rp.status = 'done'
        )
      )
  ) into v_finisher;

  if v_has_record then
    if coalesce(trim(v_record.branch), '') <> ''
      and coalesce(trim(v_record.semester), '') <> ''
      and coalesce(trim(v_record.roll_no), '') <> '' then
      v_earned := array_append(v_earned, 'profile_starter');
    end if;
    if coalesce(trim(v_record.bio), '') <> '' then
      v_earned := array_append(v_earned, 'goal_setter');
    end if;
  end if;

  if v_skills >= 5 then
    v_earned := array_append(v_earned, 'skill_explorer');
  end if;
  if v_projects >= 2 then
    v_earned := array_append(v_earned, 'project_builder');
  end if;
  if v_certs >= 1 then
    v_earned := array_append(v_earned, 'certified');
  end if;
  if v_roadmap_done >= 1 then
    v_earned := array_append(v_earned, 'roadmap_starter');
  end if;
  if v_finisher then
    v_earned := array_append(v_earned, 'roadmap_finisher');
  end if;
  if v_longest >= 7 then
    v_earned := array_append(v_earned, 'seven_day_momentum');
  end if;

  if coalesce(array_length(v_earned, 1), 0) = 0 then
    return;
  end if;

  foreach v_code in array v_earned loop
    v_new_code := null;
    insert into public.student_badges (user_id, badge_code, source, awarded_at)
    values (p_user, v_code, 'auto', now())
    on conflict (user_id, badge_code) do nothing
    returning badge_code into v_new_code;

    if v_new_code is not null then
      select b.name into v_badge_name from public.badges b where b.code = v_new_code;
      v_new_names := array_append(v_new_names, coalesce(v_badge_name, v_new_code));
    end if;
  end loop;

  if p_notify and coalesce(array_length(v_new_names, 1), 0) > 0 then
    insert into public.notifications (user_id, workspace_id, title, body, link)
    values (
      p_user,
      null,
      case
        when cardinality(v_new_names) = 1 then 'Badge unlocked: ' || v_new_names[1]
        else 'Badges unlocked: ' || cardinality(v_new_names)
      end,
      'You earned ' || array_to_string(v_new_names, ', ') || '. Open My card to see your badge shelf.',
      '#/college'
    );
  end if;
end;
$$;

-- ---------------------------------------------------------------------------
-- Daily activity + streak (meaningful actions only; IST calendar day)
-- ---------------------------------------------------------------------------
create or replace function public.touch_student_activity(p_user uuid)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_today date := (now() at time zone 'Asia/Kolkata')::date;
  v_streak public.student_streaks;
begin
  select * into v_streak
  from public.student_streaks st
  where st.user_id = p_user
  for update;

  if not found then
    insert into public.student_streaks (user_id, current_streak, longest_streak, last_active_date, updated_at)
    values (p_user, 1, 1, v_today, now());
  elsif v_streak.last_active_date = v_today then
    -- Already counted today.
    null;
  elsif v_streak.last_active_date = v_today - 1 then
    update public.student_streaks st
    set current_streak = st.current_streak + 1,
        longest_streak = greatest(st.longest_streak, st.current_streak + 1),
        last_active_date = v_today,
        updated_at = now()
    where st.user_id = p_user;
  else
    update public.student_streaks st
    set current_streak = 1,
        last_active_date = v_today,
        updated_at = now()
    where st.user_id = p_user;
  end if;

  perform public.refresh_student_badges(p_user, true);
end;
$$;

-- ---------------------------------------------------------------------------
-- Triggers: saving the card or advancing a roadmap counts as activity
-- ---------------------------------------------------------------------------
create or replace function public.student_record_engagement_trigger()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  perform public.touch_student_activity(new.user_id);
  return new;
end;
$$;

create or replace function public.roadmap_progress_engagement_trigger()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if new.status in ('in_progress', 'done') then
    perform public.touch_student_activity(new.user_id);
  else
    perform public.refresh_student_badges(new.user_id, true);
  end if;
  return new;
end;
$$;

drop trigger if exists student_records_engagement on public.student_records;
create trigger student_records_engagement
after insert or update on public.student_records
for each row execute function public.student_record_engagement_trigger();

drop trigger if exists roadmap_progress_engagement on public.roadmap_progress;
create trigger roadmap_progress_engagement
after insert or update on public.roadmap_progress
for each row execute function public.roadmap_progress_engagement_trigger();

-- ---------------------------------------------------------------------------
-- Admin recognition badges
-- ---------------------------------------------------------------------------
create or replace function public.award_student_badge(p_user uuid, p_code text)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_badge public.badges;
  v_inserted int := 0;
  v_actor text;
begin
  if auth.uid() is null then raise exception 'Not signed in'; end if;
  if not public.is_admin_of_user(p_user) then raise exception 'Not allowed'; end if;

  select * into v_badge from public.badges b where b.code = p_code;
  if not found then raise exception 'Badge not found'; end if;
  if v_badge.kind <> 'admin' then raise exception 'Only recognition badges can be awarded'; end if;

  insert into public.student_badges (user_id, badge_code, awarded_by, source, awarded_at)
  values (p_user, p_code, auth.uid(), 'admin', now())
  on conflict (user_id, badge_code) do nothing;

  get diagnostics v_inserted = row_count;

  if v_inserted > 0 then
    v_actor := coalesce(auth.jwt() ->> 'email', 'Your HOD/Dean');
    insert into public.notifications (user_id, workspace_id, title, body, link)
    values (
      p_user,
      null,
      'New recognition: ' || v_badge.name,
      v_actor || ' awarded you ' || v_badge.name || '. Tap to view your smart card.',
      '#/college'
    );
  end if;
end;
$$;

create or replace function public.revoke_student_badge(p_user uuid, p_code text)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  if auth.uid() is null then raise exception 'Not signed in'; end if;
  if not public.is_admin_of_user(p_user) then raise exception 'Not allowed'; end if;

  delete from public.student_badges sb
  where sb.user_id = p_user
    and sb.badge_code = p_code
    and sb.source = 'admin';
end;
$$;

revoke all on function public.refresh_student_badges(uuid, boolean) from public;
revoke all on function public.touch_student_activity(uuid) from public;
revoke all on function public.award_student_badge(uuid, text) from public;
revoke all on function public.revoke_student_badge(uuid, text) from public;
grant execute on function public.award_student_badge(uuid, text) to authenticated;
grant execute on function public.revoke_student_badge(uuid, text) to authenticated;

-- ---------------------------------------------------------------------------
-- Row-Level Security
-- ---------------------------------------------------------------------------
alter table public.badges enable row level security;
alter table public.student_badges enable row level security;
alter table public.student_streaks enable row level security;

drop policy if exists "badges: read catalog" on public.badges;
create policy "badges: read catalog" on public.badges
  for select to authenticated using (true);

drop policy if exists "student badges: read own or admin" on public.student_badges;
create policy "student badges: read own or admin" on public.student_badges
  for select to authenticated
  using (user_id = auth.uid() or public.is_admin_of_user(user_id));

drop policy if exists "student streaks: read own or admin" on public.student_streaks;
create policy "student streaks: read own or admin" on public.student_streaks
  for select to authenticated
  using (user_id = auth.uid() or public.is_admin_of_user(user_id));

revoke insert, update, delete on public.badges from authenticated, anon;
revoke insert, update, delete on public.student_badges from authenticated, anon;
revoke insert, update, delete on public.student_streaks from authenticated, anon;
grant select on public.badges to authenticated;
grant select on public.student_badges to authenticated;
grant select on public.student_streaks to authenticated;

-- ---------------------------------------------------------------------------
-- Backfill existing students (no notification spam on migration)
-- ---------------------------------------------------------------------------
insert into public.student_streaks (user_id, current_streak, longest_streak, last_active_date)
select a.user_id, 1, 1, max(a.active_date)
from (
  select sr.user_id, (sr.updated_at at time zone 'Asia/Kolkata')::date as active_date
  from public.student_records sr
  union all
  select rp.user_id, (rp.updated_at at time zone 'Asia/Kolkata')::date as active_date
  from public.roadmap_progress rp
) a
group by a.user_id
on conflict (user_id) do nothing;

do $$
declare
  r record;
begin
  for r in
    select distinct x.user_id
    from (
      select sr.user_id from public.student_records sr
      union
      select rp.user_id from public.roadmap_progress rp
    ) x
  loop
    perform public.refresh_student_badges(r.user_id, false);
  end loop;
end;
$$;
