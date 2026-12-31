-- PullOut College Workspaces
-- Multi-tenant institute -> department workspaces with admin-pushed timetables,
-- roadmaps, announcements and student skill cards.
--
-- Roles:
--   institute_admin (Dean)  : owns the institute workspace
--   department_admin (HOD)  : owns a department workspace + join code
--   student                 : joins a department with a code, approved by an admin
--
-- Security model: every table is protected with Row-Level Security. Helper
-- functions are SECURITY DEFINER so policies can check membership without
-- recursing into RLS.

-- ---------------------------------------------------------------------------
-- Extensions & profiles
-- ---------------------------------------------------------------------------
create extension if not exists pgcrypto;

create table if not exists public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  email text,
  full_name text not null default '',
  created_at timestamptz not null default now()
);

create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.profiles (id, email, full_name)
  values (
    new.id,
    lower(coalesce(new.email, '')),
    coalesce(new.raw_user_meta_data ->> 'full_name', new.raw_user_meta_data ->> 'name', '')
  )
  on conflict (id) do update
    set email = excluded.email,
        full_name = case when public.profiles.full_name = '' then excluded.full_name else public.profiles.full_name end;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

insert into public.profiles (id, email, full_name)
select id, lower(coalesce(email, '')), coalesce(raw_user_meta_data ->> 'full_name', raw_user_meta_data ->> 'name', '')
from auth.users
on conflict (id) do nothing;

-- ---------------------------------------------------------------------------
-- Admin whitelist (only these e-mail addresses can hold admin roles)
-- Seed: Dean = saksham194567@gmail.com, HOD = saksham.singhsk.cs26@ggits.net
-- ---------------------------------------------------------------------------
create table if not exists public.admin_whitelist (
  id uuid primary key default gen_random_uuid(),
  email text not null unique,
  role text not null check (role in ('dean', 'hod')),
  active boolean not null default true,
  created_at timestamptz not null default now()
);

insert into public.admin_whitelist (email, role)
values
  ('saksham194567@gmail.com', 'dean'),
  ('saksham.singhsk.cs26@ggits.net', 'hod')
on conflict (email) do update set role = excluded.role, active = true;

-- ---------------------------------------------------------------------------
-- Workspaces & membership
-- ---------------------------------------------------------------------------
create table if not exists public.workspaces (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(trim(name)) between 2 and 80),
  kind text not null check (kind in ('institute', 'department')),
  parent_id uuid references public.workspaces (id) on delete cascade,
  join_code text unique,
  created_by uuid not null references auth.users (id),
  created_at timestamptz not null default now(),
  check (
    (kind = 'institute' and parent_id is null) or
    (kind = 'department' and parent_id is not null and join_code is not null)
  )
);

create table if not exists public.workspace_members (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces (id) on delete cascade,
  user_id uuid not null references auth.users (id) on delete cascade,
  role text not null check (role in ('institute_admin', 'department_admin', 'student')),
  status text not null default 'pending' check (status in ('pending', 'approved', 'rejected')),
  branch text,
  semester text,
  roll_no text,
  requested_at timestamptz not null default now(),
  approved_at timestamptz,
  approved_by uuid references auth.users (id),
  unique (workspace_id, user_id)
);

create index if not exists workspace_members_ws_idx on public.workspace_members (workspace_id);
create index if not exists workspace_members_user_idx on public.workspace_members (user_id);

-- ---------------------------------------------------------------------------
-- Timetables
-- ---------------------------------------------------------------------------
create table if not exists public.timetable_batches (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces (id) on delete cascade,
  title text not null check (char_length(trim(title)) between 2 and 120),
  exam_type text not null default 'exam',
  notes text not null default '',
  source text not null default 'manual' check (source in ('manual', 'pdf')),
  source_file_path text,
  status text not null default 'draft' check (status in ('draft', 'published')),
  created_by uuid not null references auth.users (id),
  created_at timestamptz not null default now(),
  published_at timestamptz
);

create table if not exists public.timetable_entries (
  id uuid primary key default gen_random_uuid(),
  batch_id uuid not null references public.timetable_batches (id) on delete cascade,
  workspace_id uuid not null references public.workspaces (id) on delete cascade,
  subject_code text not null default '',
  subject_name text not null,
  exam_date date not null,
  start_time text,
  end_time text,
  branch text not null default '',
  semester text not null default '',
  venue text not null default '',
  sort_order int not null default 0
);

create index if not exists timetable_entries_batch_idx on public.timetable_entries (batch_id);
create index if not exists timetable_entries_ws_idx on public.timetable_entries (workspace_id, exam_date);

-- ---------------------------------------------------------------------------
-- Announcements
-- ---------------------------------------------------------------------------
create table if not exists public.announcements (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces (id) on delete cascade,
  title text not null,
  body text not null default '',
  created_by uuid not null references auth.users (id),
  created_at timestamptz not null default now()
);

-- ---------------------------------------------------------------------------
-- Skill roadmaps
-- ---------------------------------------------------------------------------
create table if not exists public.roadmaps (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces (id) on delete cascade,
  title text not null,
  description text not null default '',
  published boolean not null default false,
  created_by uuid not null references auth.users (id),
  created_at timestamptz not null default now()
);

create table if not exists public.roadmap_items (
  id uuid primary key default gen_random_uuid(),
  roadmap_id uuid not null references public.roadmaps (id) on delete cascade,
  title text not null,
  description text not null default '',
  resource_url text not null default '',
  order_index int not null default 0
);

create table if not exists public.roadmap_progress (
  id uuid primary key default gen_random_uuid(),
  item_id uuid not null references public.roadmap_items (id) on delete cascade,
  user_id uuid not null references auth.users (id) on delete cascade,
  status text not null default 'todo' check (status in ('todo', 'in_progress', 'done')),
  updated_at timestamptz not null default now(),
  unique (item_id, user_id)
);

-- ---------------------------------------------------------------------------
-- Student skill profile (visible to the student + admins of their department)
-- ---------------------------------------------------------------------------
create table if not exists public.student_records (
  user_id uuid primary key references auth.users (id) on delete cascade,
  branch text not null default '',
  semester text not null default '',
  roll_no text not null default '',
  cgpa numeric(4, 2) check (cgpa is null or (cgpa >= 0 and cgpa <= 10)),
  bio text not null default '',
  sgpa jsonb not null default '[]'::jsonb,
  skills jsonb not null default '[]'::jsonb,
  projects jsonb not null default '[]'::jsonb,
  certifications jsonb not null default '[]'::jsonb,
  updated_at timestamptz not null default now()
);

-- ---------------------------------------------------------------------------
-- Notifications & Web Push subscriptions
-- ---------------------------------------------------------------------------
create table if not exists public.notifications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  workspace_id uuid references public.workspaces (id) on delete cascade,
  title text not null,
  body text not null default '',
  link text not null default '#/college',
  read boolean not null default false,
  created_at timestamptz not null default now()
);

create table if not exists public.push_subscriptions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  endpoint text not null,
  p256dh text not null,
  auth text not null,
  user_agent text not null default '',
  created_at timestamptz not null default now(),
  unique (user_id, endpoint)
);

-- ---------------------------------------------------------------------------
-- Helper functions (SECURITY DEFINER, bypass RLS safely)
-- ---------------------------------------------------------------------------
create or replace function public.is_ws_admin(ws uuid)
returns boolean
language sql stable security definer set search_path = public
as $$
  select exists (
    select 1 from public.workspace_members wm
    where wm.workspace_id = ws
      and wm.user_id = auth.uid()
      and wm.status = 'approved'
      and wm.role in ('institute_admin', 'department_admin')
  ) or exists (
    select 1
    from public.workspaces child
    join public.workspace_members wm on wm.workspace_id = child.parent_id
    where child.id = ws
      and wm.user_id = auth.uid()
      and wm.status = 'approved'
      and wm.role = 'institute_admin'
  );
$$;

create or replace function public.is_ws_member(ws uuid)
returns boolean
language sql stable security definer set search_path = public
as $$
  select exists (
    select 1 from public.workspace_members wm
    where wm.workspace_id = ws
      and wm.user_id = auth.uid()
      and wm.status = 'approved'
  );
$$;

create or replace function public.can_see_ws(ws uuid)
returns boolean
language sql stable security definer set search_path = public
as $$
  select exists (
      select 1 from public.workspace_members wm
      where wm.workspace_id = ws and wm.user_id = auth.uid()
    )
    or public.is_ws_admin(ws)
    or exists (select 1 from public.workspaces w where w.id = ws and w.kind = 'institute');
$$;

create or replace function public.can_access_roadmap_item(p_item uuid)
returns boolean
language sql stable security definer set search_path = public
as $$
  select exists (
    select 1
    from public.roadmap_items i
    join public.roadmaps r on r.id = i.roadmap_id
    where i.id = p_item
      and ((r.published = true and public.is_ws_member(r.workspace_id)) or public.is_ws_admin(r.workspace_id))
  );
$$;

create or replace function public.is_admin_of_user(target uuid)
returns boolean
language sql stable security definer set search_path = public
as $$
  select target = auth.uid() or exists (
    -- same workspace admin (department admin or institute admin of that workspace)
    select 1
    from public.workspace_members admin
    join public.workspace_members mem on mem.workspace_id = admin.workspace_id
    where admin.user_id = auth.uid()
      and admin.status = 'approved'
      and admin.role in ('institute_admin', 'department_admin')
      and mem.user_id = target
      and mem.status = 'approved'
  ) or exists (
    -- institute admin sees students of child departments
    select 1
    from public.workspace_members admin
    join public.workspaces inst on inst.id = admin.workspace_id and inst.kind = 'institute'
    join public.workspaces dept on dept.parent_id = inst.id
    join public.workspace_members mem on mem.workspace_id = dept.id
    where admin.user_id = auth.uid()
      and admin.status = 'approved'
      and admin.role = 'institute_admin'
      and mem.user_id = target
      and mem.status = 'approved'
  );
$$;

create or replace function public.my_admin_roles()
returns table (role text)
language sql stable security definer set search_path = public
as $$
  select w.role
  from public.admin_whitelist w
  where lower(w.email) = lower(coalesce(auth.jwt() ->> 'email', ''))
    and w.active = true;
$$;

revoke all on function public.is_ws_admin(uuid) from public;
revoke all on function public.is_ws_member(uuid) from public;
revoke all on function public.can_see_ws(uuid) from public;
revoke all on function public.is_admin_of_user(uuid) from public;
revoke all on function public.can_access_roadmap_item(uuid) from public;
revoke all on function public.my_admin_roles() from public;
grant execute on function public.is_ws_admin(uuid) to authenticated;
grant execute on function public.is_ws_member(uuid) to authenticated;
grant execute on function public.can_see_ws(uuid) to authenticated;
grant execute on function public.is_admin_of_user(uuid) to authenticated;
grant execute on function public.can_access_roadmap_item(uuid) to authenticated;
grant execute on function public.my_admin_roles() to authenticated;

-- ---------------------------------------------------------------------------
-- RPCs: workspace bootstrap and joining
-- ---------------------------------------------------------------------------
create or replace function public.create_institute(p_name text)
returns public.workspaces
language plpgsql security definer set search_path = public
as $$
declare
  v_role text;
  v_ws public.workspaces;
begin
  if auth.uid() is null then raise exception 'Not signed in'; end if;
  select role into v_role from public.admin_whitelist
    where lower(email) = lower(coalesce(auth.jwt() ->> 'email', '')) and active = true;
  if v_role is distinct from 'dean' then
    raise exception 'Only a whitelisted Dean can create an institute workspace';
  end if;

  select * into v_ws from public.workspaces
    where kind = 'institute' and created_by = auth.uid() limit 1;
  if found then return v_ws; end if;

  if coalesce(char_length(trim(p_name)), 0) < 2 then
    raise exception 'Enter an institute name';
  end if;

  insert into public.workspaces (name, kind, created_by)
  values (trim(p_name), 'institute', auth.uid())
  returning * into v_ws;

  insert into public.workspace_members (workspace_id, user_id, role, status, approved_at, approved_by)
  values (v_ws.id, auth.uid(), 'institute_admin', 'approved', now(), auth.uid());

  return v_ws;
end;
$$;

create or replace function public.create_department(p_institute uuid, p_name text)
returns public.workspaces
language plpgsql security definer set search_path = public
as $$
declare
  v_role text;
  v_ws public.workspaces;
  v_code text;
  v_try int := 0;
begin
  if auth.uid() is null then raise exception 'Not signed in'; end if;
  select role into v_role from public.admin_whitelist
    where lower(email) = lower(coalesce(auth.jwt() ->> 'email', '')) and active = true;
  if v_role is null or v_role not in ('dean', 'hod') then
    raise exception 'Only a whitelisted Dean or HOD can create a department workspace';
  end if;

  if not exists (select 1 from public.workspaces where id = p_institute and kind = 'institute') then
    raise exception 'Institute workspace not found';
  end if;
  if coalesce(char_length(trim(p_name)), 0) < 2 then
    raise exception 'Enter a department name';
  end if;

  -- 6-character human-friendly code (no 0/O/1/I confusion)
  loop
    v_try := v_try + 1;
    v_code := '';
    for i in 1..6 loop
      v_code := v_code || substr('ABCDEFGHJKLMNPQRSTUVWXYZ23456789', 1 + floor(random() * 32)::int, 1);
    end loop;
    exit when not exists (select 1 from public.workspaces where join_code = v_code);
    if v_try > 20 then raise exception 'Could not generate a join code, try again'; end if;
  end loop;

  insert into public.workspaces (name, kind, parent_id, join_code, created_by)
  values (trim(p_name), 'department', p_institute, v_code, auth.uid())
  returning * into v_ws;

  insert into public.workspace_members (workspace_id, user_id, role, status, approved_at, approved_by)
  values (v_ws.id, auth.uid(), 'department_admin', 'approved', now(), auth.uid());

  return v_ws;
end;
$$;

create or replace function public.join_with_code(p_code text)
returns table (workspace_id uuid, workspace_name text, join_status text)
language plpgsql security definer set search_path = public
as $$
declare
  v_ws public.workspaces;
  v_member public.workspace_members;
begin
  if auth.uid() is null then raise exception 'Not signed in'; end if;
  if coalesce(trim(p_code), '') = '' then raise exception 'Enter a join code'; end if;

  select * into v_ws from public.workspaces
    where kind = 'department' and upper(join_code) = upper(trim(p_code))
    limit 1;
  if not found then raise exception 'That join code is not valid'; end if;

  select * into v_member from public.workspace_members wm
    where wm.workspace_id = v_ws.id and wm.user_id = auth.uid();

  if not found then
    insert into public.workspace_members (workspace_id, user_id, role, status)
    values (v_ws.id, auth.uid(), 'student', 'pending')
    returning * into v_member;
  elsif v_member.status = 'rejected' then
    update public.workspace_members wm
      set status = 'pending', requested_at = now()
      where wm.id = v_member.id
      returning * into v_member;
  end if;

  return query select v_ws.id, v_ws.name, v_member.status;
end;
$$;

create or replace function public.rotate_join_code(p_workspace uuid)
returns text
language plpgsql security definer set search_path = public
as $$
declare
  v_code text;
  v_try int := 0;
begin
  if not public.is_ws_admin(p_workspace) then raise exception 'Not allowed'; end if;
  if not exists (select 1 from public.workspaces where id = p_workspace and kind = 'department') then
    raise exception 'Only department workspaces have a join code';
  end if;
  loop
    v_try := v_try + 1;
    v_code := '';
    for i in 1..6 loop
      v_code := v_code || substr('ABCDEFGHJKLMNPQRSTUVWXYZ23456789', 1 + floor(random() * 32)::int, 1);
    end loop;
    exit when not exists (select 1 from public.workspaces where join_code = v_code);
    if v_try > 20 then raise exception 'Could not generate a join code, try again'; end if;
  end loop;
  update public.workspaces set join_code = v_code where id = p_workspace;
  return v_code;
end;
$$;

revoke all on function public.create_institute(text) from public;
revoke all on function public.create_department(uuid, text) from public;
revoke all on function public.join_with_code(text) from public;
revoke all on function public.rotate_join_code(uuid) from public;
grant execute on function public.create_institute(text) to authenticated;
grant execute on function public.create_department(uuid, text) to authenticated;
grant execute on function public.join_with_code(text) to authenticated;
grant execute on function public.rotate_join_code(uuid) to authenticated;

-- ---------------------------------------------------------------------------
-- Row-Level Security
-- ---------------------------------------------------------------------------
alter table public.profiles enable row level security;
alter table public.admin_whitelist enable row level security;
alter table public.workspaces enable row level security;
alter table public.workspace_members enable row level security;
alter table public.timetable_batches enable row level security;
alter table public.timetable_entries enable row level security;
alter table public.announcements enable row level security;
alter table public.roadmaps enable row level security;
alter table public.roadmap_items enable row level security;
alter table public.roadmap_progress enable row level security;
alter table public.student_records enable row level security;
alter table public.notifications enable row level security;
alter table public.push_subscriptions enable row level security;

-- profiles
create policy "profiles: read own or admin of user" on public.profiles
  for select to authenticated using (id = auth.uid() or public.is_admin_of_user(id));
create policy "profiles: update own" on public.profiles
  for update to authenticated using (id = auth.uid()) with check (id = auth.uid());
create policy "profiles: insert own" on public.profiles
  for insert to authenticated with check (id = auth.uid());

-- whitelist: a user may only read their own whitelist row (to know their admin role)
create policy "whitelist: read own email" on public.admin_whitelist
  for select to authenticated
  using (lower(email) = lower(coalesce(auth.jwt() ->> 'email', '')));

-- workspaces: members + admins; institutes are listable so an HOD can pick one
create policy "workspaces: read visible" on public.workspaces
  for select to authenticated using (public.can_see_ws(id));
create policy "workspaces: admins update" on public.workspaces
  for update to authenticated using (public.is_ws_admin(id)) with check (public.is_ws_admin(id));

-- workspace members
create policy "members: read own or admin" on public.workspace_members
  for select to authenticated using (user_id = auth.uid() or public.is_ws_admin(workspace_id));
create policy "members: admins update" on public.workspace_members
  for update to authenticated using (public.is_ws_admin(workspace_id)) with check (public.is_ws_admin(workspace_id));
create policy "members: admins delete" on public.workspace_members
  for delete to authenticated using (public.is_ws_admin(workspace_id));

-- timetable batches
create policy "batches: read" on public.timetable_batches
  for select to authenticated using (
    (status = 'published' and public.is_ws_member(workspace_id)) or public.is_ws_admin(workspace_id)
  );
create policy "batches: admin insert" on public.timetable_batches
  for insert to authenticated with check (public.is_ws_admin(workspace_id) and created_by = auth.uid());
create policy "batches: admin update" on public.timetable_batches
  for update to authenticated using (public.is_ws_admin(workspace_id)) with check (public.is_ws_admin(workspace_id));
create policy "batches: admin delete" on public.timetable_batches
  for delete to authenticated using (public.is_ws_admin(workspace_id));

-- timetable entries
create policy "entries: read" on public.timetable_entries
  for select to authenticated using (
    public.is_ws_admin(workspace_id)
    or (
      public.is_ws_member(workspace_id)
      and exists (
        select 1 from public.timetable_batches b
        where b.id = batch_id and b.status = 'published'
      )
    )
  );
create policy "entries: admin insert" on public.timetable_entries
  for insert to authenticated with check (public.is_ws_admin(workspace_id));
create policy "entries: admin update" on public.timetable_entries
  for update to authenticated using (public.is_ws_admin(workspace_id)) with check (public.is_ws_admin(workspace_id));
create policy "entries: admin delete" on public.timetable_entries
  for delete to authenticated using (public.is_ws_admin(workspace_id));

-- announcements
create policy "announcements: read" on public.announcements
  for select to authenticated using (public.is_ws_member(workspace_id) or public.is_ws_admin(workspace_id));
create policy "announcements: admin insert" on public.announcements
  for insert to authenticated with check (public.is_ws_admin(workspace_id) and created_by = auth.uid());
create policy "announcements: admin update" on public.announcements
  for update to authenticated using (public.is_ws_admin(workspace_id)) with check (public.is_ws_admin(workspace_id));
create policy "announcements: admin delete" on public.announcements
  for delete to authenticated using (public.is_ws_admin(workspace_id));

-- roadmaps
create policy "roadmaps: read" on public.roadmaps
  for select to authenticated using (
    (published = true and public.is_ws_member(workspace_id)) or public.is_ws_admin(workspace_id)
  );
create policy "roadmaps: admin insert" on public.roadmaps
  for insert to authenticated with check (public.is_ws_admin(workspace_id) and created_by = auth.uid());
create policy "roadmaps: admin update" on public.roadmaps
  for update to authenticated using (public.is_ws_admin(workspace_id)) with check (public.is_ws_admin(workspace_id));
create policy "roadmaps: admin delete" on public.roadmaps
  for delete to authenticated using (public.is_ws_admin(workspace_id));

-- roadmap items
create policy "roadmap items: read" on public.roadmap_items
  for select to authenticated using (
    exists (
      select 1 from public.roadmaps r
      where r.id = roadmap_id
        and ((r.published = true and public.is_ws_member(r.workspace_id)) or public.is_ws_admin(r.workspace_id))
    )
  );
create policy "roadmap items: admin insert" on public.roadmap_items
  for insert to authenticated with check (
    exists (
      select 1 from public.roadmaps r
      where r.id = roadmap_id and public.is_ws_admin(r.workspace_id)
    )
  );
create policy "roadmap items: admin update" on public.roadmap_items
  for update to authenticated using (
    exists (
      select 1 from public.roadmaps r
      where r.id = roadmap_id and public.is_ws_admin(r.workspace_id)
    )
  );
create policy "roadmap items: admin delete" on public.roadmap_items
  for delete to authenticated using (
    exists (
      select 1 from public.roadmaps r
      where r.id = roadmap_id and public.is_ws_admin(r.workspace_id)
    )
  );

-- roadmap progress (student ticks off items)
create policy "roadmap progress: read own or admin" on public.roadmap_progress
  for select to authenticated using (user_id = auth.uid() or public.is_admin_of_user(user_id));
create policy "roadmap progress: insert own" on public.roadmap_progress
  for insert to authenticated with check (user_id = auth.uid() and public.can_access_roadmap_item(item_id));
create policy "roadmap progress: update own" on public.roadmap_progress
  for update to authenticated using (user_id = auth.uid())
  with check (user_id = auth.uid() and public.can_access_roadmap_item(item_id));
create policy "roadmap progress: delete own" on public.roadmap_progress
  for delete to authenticated using (user_id = auth.uid());

-- student records (the admin-facing student card data)
create policy "student records: read own or admin" on public.student_records
  for select to authenticated using (user_id = auth.uid() or public.is_admin_of_user(user_id));
create policy "student records: insert own" on public.student_records
  for insert to authenticated with check (user_id = auth.uid());
create policy "student records: update own" on public.student_records
  for update to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());

-- notifications: only the recipient can read/update/delete (inserts via service role edge function)
create policy "notifications: read own" on public.notifications
  for select to authenticated using (user_id = auth.uid());
create policy "notifications: update own" on public.notifications
  for update to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy "notifications: delete own" on public.notifications
  for delete to authenticated using (user_id = auth.uid());

-- push subscriptions
create policy "push subs: read own" on public.push_subscriptions
  for select to authenticated using (user_id = auth.uid());
create policy "push subs: insert own" on public.push_subscriptions
  for insert to authenticated with check (user_id = auth.uid());
create policy "push subs: update own" on public.push_subscriptions
  for update to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy "push subs: delete own" on public.push_subscriptions
  for delete to authenticated using (user_id = auth.uid());

-- ---------------------------------------------------------------------------
-- Storage: private bucket for source timetable PDFs
-- Path convention: {workspace_id}/{timestamp}-{file}.pdf
-- ---------------------------------------------------------------------------
insert into storage.buckets (id, name, public)
values ('timetables', 'timetables', false)
on conflict (id) do nothing;

create policy "timetables: workspace admins read" on storage.objects
  for select to authenticated using (
    bucket_id = 'timetables'
    and split_part(name, '/', 1) ~ '^[0-9a-f-]{36}$'
    and public.is_ws_admin(split_part(name, '/', 1)::uuid)
  );
create policy "timetables: workspace admins upload" on storage.objects
  for insert to authenticated with check (
    bucket_id = 'timetables'
    and split_part(name, '/', 1) ~ '^[0-9a-f-]{36}$'
    and public.is_ws_admin(split_part(name, '/', 1)::uuid)
  );
create policy "timetables: workspace admins delete" on storage.objects
  for delete to authenticated using (
    bucket_id = 'timetables'
    and split_part(name, '/', 1) ~ '^[0-9a-f-]{36}$'
    and public.is_ws_admin(split_part(name, '/', 1)::uuid)
  );

-- ---------------------------------------------------------------------------
-- Realtime (notifications give the in-app bell/banner its live moment)
-- ---------------------------------------------------------------------------
do $$
begin
  begin
    alter publication supabase_realtime add table public.notifications;
  exception when duplicate_object then null;
  end;
  begin
    alter publication supabase_realtime add table public.announcements;
  exception when duplicate_object then null;
  end;
  begin
    alter publication supabase_realtime add table public.timetable_batches;
  exception when duplicate_object then null;
  end;
end $$;
