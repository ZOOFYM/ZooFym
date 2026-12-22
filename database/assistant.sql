-- Department of Zoology portal: research assistant (PubMed + AI).
-- Run ONCE, after messaging.sql. Supabase > SQL Editor > New query > paste > Run.
--
-- What it adds
--   * a daily credit budget for each person, so the AI bill stays under control
--   * a place to keep the answers and review articles that people choose to save
-- The assistant itself runs in the Edge Function "research-assistant" (see supabase/functions).

-------------------------------------------------------------------------------
-- Settings the admin can change (Table editor > ai_settings)
-------------------------------------------------------------------------------
create table public.ai_settings (
  key   text primary key,
  value int  not null check (value between 0 and 100000)
);
insert into public.ai_settings (key, value) values
  ('daily_credits_lecturer', 100),   -- a short answer costs 1 credit, a full review article 12 to 20
  ('daily_credits_admin',    300);

alter table public.ai_settings enable row level security;
create policy ai_settings_read on public.ai_settings for select to authenticated using (public.is_staff());
create policy ai_settings_admin on public.ai_settings for update to authenticated
  using (public.is_admin()) with check (public.is_admin());
revoke all on public.ai_settings from anon, authenticated;
grant select, update on public.ai_settings to authenticated;

-------------------------------------------------------------------------------
-- Credits used per person per day (Cairo time)
-------------------------------------------------------------------------------
create table public.ai_usage (
  user_id uuid not null references public.profiles(id) on delete cascade,
  day     date not null,
  credits int  not null default 0 check (credits >= 0),
  primary key (user_id, day)
);
alter table public.ai_usage enable row level security;
create policy ai_usage_read on public.ai_usage for select to authenticated
  using (user_id = auth.uid() or public.is_admin());
revoke all on public.ai_usage from anon, authenticated;
grant select on public.ai_usage to authenticated;

create or replace function public.ai_daily_limit() returns int
language sql stable security definer set search_path = public as $$
  select coalesce((select s.value from ai_settings s
                   where s.key = case when p.role = 'admin' then 'daily_credits_admin' else 'daily_credits_lecturer' end), 0)
  from profiles p where p.id = auth.uid() and p.status = 'approved' and p.role in ('instructor', 'admin')
$$;

-- how many credits are left today
create or replace function public.ai_status() returns table (daily int, used int, remaining int)
language plpgsql stable security definer set search_path = public as $$
declare v_limit int; v_used int;
begin
  if not public.is_staff() then raise exception 'The research assistant is for teaching staff'; end if;
  v_limit := public.ai_daily_limit();
  select coalesce(sum(u.credits), 0) into v_used from ai_usage u
   where u.user_id = auth.uid() and u.day = (now() at time zone 'Africa/Cairo')::date;
  return query select v_limit, v_used, greatest(v_limit - v_used, 0);
end $$;

-- spend credits; refuses when the day's budget is used up
create or replace function public.ai_take(p_credits int) returns int
language plpgsql security definer set search_path = public as $$
declare v_limit int; v_used int; v_day date := (now() at time zone 'Africa/Cairo')::date;
begin
  if not public.is_staff() then raise exception 'The research assistant is for teaching staff'; end if;
  if p_credits is null or p_credits not between 1 and 10 then raise exception 'Invalid amount'; end if;
  v_limit := public.ai_daily_limit();
  if p_credits > v_limit then raise exception 'You have used all of today''s credits. They renew at midnight (Cairo time).'; end if;
  insert into ai_usage as u (user_id, day, credits) values (auth.uid(), v_day, p_credits)
  on conflict (user_id, day) do update set credits = u.credits + p_credits
    where u.credits + p_credits <= v_limit
  returning u.credits into v_used;
  if v_used is null then
    raise exception 'You have used all of today''s credits. They renew at midnight (Cairo time).';
  end if;
  return v_limit - v_used;
end $$;

-- give credits back when the assistant could not finish (only the Edge Function may call this)
create or replace function public.ai_refund(p_user uuid, p_credits int) returns void
language sql security definer set search_path = public as $$
  update ai_usage set credits = greatest(credits - least(greatest(p_credits, 0), 10), 0)
  where user_id = p_user and day = (now() at time zone 'Africa/Cairo')::date
$$;

revoke execute on function public.ai_daily_limit(), public.ai_status(), public.ai_take(int), public.ai_refund(uuid, int)
  from public, anon, authenticated;
grant execute on function public.ai_daily_limit(), public.ai_status(), public.ai_take(int) to authenticated;
grant execute on function public.ai_refund(uuid, int) to service_role;

-------------------------------------------------------------------------------
-- Saved answers and review articles (private to their owner)
-------------------------------------------------------------------------------
create table public.ai_items (
  id         uuid primary key default gen_random_uuid(),
  user_id    uuid not null default auth.uid() references public.profiles(id) on delete cascade,
  kind       text not null check (kind in ('answer', 'review')),
  title      text not null check (length(title) between 1 and 240),
  prompt     text not null default '' check (length(prompt) <= 3000),
  body       jsonb not null check (length(body::text) <= 900000),
  created_at timestamptz not null default now()
);
create index ai_items_owner on public.ai_items (user_id, created_at desc);

alter table public.ai_items enable row level security;
create policy ai_items_read on public.ai_items for select to authenticated
  using (user_id = auth.uid() and public.is_staff());
create policy ai_items_add on public.ai_items for insert to authenticated
  with check (user_id = auth.uid() and public.is_staff()
              and (select count(*) from public.ai_items i where i.user_id = auth.uid()) < 300);
create policy ai_items_delete on public.ai_items for delete to authenticated
  using (user_id = auth.uid());
revoke all on public.ai_items from anon, authenticated;
grant select, insert, delete on public.ai_items to authenticated;
