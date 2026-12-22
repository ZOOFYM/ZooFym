-- Department of Zoology portal: database, permissions and server-side quiz marking.
-- Run ONCE in a new Supabase project: SQL Editor > New query > paste > Run.

create extension if not exists pgcrypto with schema extensions;

-------------------------------------------------------------------------------
-- Tables
-------------------------------------------------------------------------------
create table public.profiles (
  id          uuid primary key references auth.users(id) on delete cascade,
  email       text,
  login_id    text unique check (login_id ~ '^[a-z0-9][a-z0-9._-]{1,39}$'),
  must_change boolean not null default false,   -- still using an issued password
  photo_path  text,                             -- staff photo on the People page
  full_name   text not null default '',
  student_no  text,
  level       int  check (level between 1 and 4),
  role        text not null default 'student' check (role in ('student','instructor','admin')),
  status      text not null default 'pending' check (status in ('pending','approved','rejected')),
  created_at  timestamptz not null default now()
);

create table public.courses (
  id           uuid primary key default gen_random_uuid(),
  slug         text not null unique check (slug ~ '^[a-z0-9-]+$'),
  code         text,
  title        text not null check (length(trim(title)) between 1 and 160),
  level        int check (level between 1 and 4),
  term         int check (term between 1 and 3),
  credit_hours numeric check (credit_hours > 0 and credit_hours <= 12),
  summary      text not null default '',
  topics       text[] not null default '{}',
  accent       text not null default 'hema' check (accent in ('hema','eosin','alcian','green')),
  specimen     text check (specimen in ('tissue','medusa','nerve')),
  sort         int not null default 0
);

create table public.course_instructors (
  course_id     uuid not null references public.courses(id) on delete cascade,
  instructor_id uuid not null references public.profiles(id) on delete cascade,
  primary key (course_id, instructor_id)
);

create table public.materials (
  id           uuid primary key default gen_random_uuid(),
  course_id    uuid not null references public.courses(id) on delete cascade,
  title        text not null check (length(trim(title)) between 1 and 200),
  kind         text not null default 'lecture' check (kind in ('lecture','lab','reference','video')),
  storage_path text,
  url          text check (url ~* '^https?://'),
  created_by   uuid default auth.uid() references public.profiles(id) on delete set null,
  created_at   timestamptz not null default now(),
  check (num_nonnulls(storage_path, url) = 1),
  check (storage_path is null or storage_path like course_id::text || '/%')
);

create table public.quizzes (
  id             uuid primary key default gen_random_uuid(),
  course_id      uuid not null references public.courses(id) on delete cascade,
  title          text not null check (length(trim(title)) between 1 and 200),
  duration_min   int not null default 15 check (duration_min between 1 and 240),
  opens_at       timestamptz,
  closes_at      timestamptz,
  published      boolean not null default false,
  question_count int not null default 0,
  total_points   int not null default 0,
  created_by     uuid default auth.uid() references public.profiles(id) on delete set null,
  created_at     timestamptz not null default now(),
  check (closes_at is null or opens_at is null or closes_at > opens_at)
);

create table public.questions (
  id       uuid primary key default gen_random_uuid(),
  quiz_id  uuid not null references public.quizzes(id) on delete cascade,
  position int not null,
  prompt   text not null check (length(trim(prompt)) > 0),
  options  jsonb not null check (jsonb_typeof(options) = 'array' and jsonb_array_length(options) between 2 and 6),
  points   int not null default 1 check (points between 1 and 100),
  image_path text
);

-- Correct answers live apart from the questions, so students can never read them.
create table public.question_keys (
  question_id   uuid primary key references public.questions(id) on delete cascade,
  correct_index int not null check (correct_index >= 0),
  explanation   text not null default ''
);

create table public.attempts (
  id           uuid primary key default gen_random_uuid(),
  quiz_id      uuid not null references public.quizzes(id) on delete cascade,
  student_id   uuid not null references public.profiles(id) on delete cascade,
  started_at   timestamptz not null default now(),
  deadline     timestamptz not null,
  submitted_at timestamptz,
  answers      jsonb not null default '{}',
  score        numeric,
  max_score    numeric,
  unique (quiz_id, student_id)
);

create table public.timetable_entries (
  id           uuid primary key default gen_random_uuid(),
  level        int not null check (level between 1 and 4),
  day          int not null check (day between 0 and 6),   -- 0 = Saturday
  start_time   time not null,
  end_time     time not null,
  course_title text not null,
  kind         text not null default 'lecture' check (kind in ('lecture','lab','section')),
  room         text not null default '',
  lecturer     text not null default '',
  check (end_time > start_time)
);

-------------------------------------------------------------------------------
-- New accounts always start as a pending student.
-- Role and status are never taken from what the visitor sends.
-------------------------------------------------------------------------------
create or replace function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  insert into public.profiles (id, email, full_name, student_no, level)
  values (
    new.id,
    new.email,
    left(coalesce(new.raw_user_meta_data->>'full_name', ''), 120),
    left(new.raw_user_meta_data->>'student_no', 40),
    case when new.raw_user_meta_data->>'level' ~ '^[1-4]$'
         then (new.raw_user_meta_data->>'level')::int end
  );
  return new;
end $$;

create trigger on_auth_user_created
after insert on auth.users
for each row execute function public.handle_new_user();

-------------------------------------------------------------------------------
-- Permission helpers
-------------------------------------------------------------------------------
create or replace function public.is_approved() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from profiles where id = auth.uid() and status = 'approved')
$$;

create or replace function public.is_admin() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from profiles where id = auth.uid() and status = 'approved' and role = 'admin')
$$;

create or replace function public.can_manage(p_course uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select public.is_admin() or exists (
    select 1 from course_instructors ci
    join profiles p on p.id = ci.instructor_id
    where ci.course_id = p_course and p.id = auth.uid()
      and p.role = 'instructor' and p.status = 'approved')
$$;

create or replace function public.quiz_course(p_quiz uuid) returns uuid
language sql stable security definer set search_path = public as $$
  select course_id from quizzes where id = p_quiz
$$;

create or replace function public.can_manage_path(p_path text) returns boolean
language plpgsql stable security definer set search_path = public as $$
begin
  if split_part(p_path, '/', 1) !~ '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$' then
    return false;
  end if;
  return public.can_manage(split_part(p_path, '/', 1)::uuid);
end $$;

-------------------------------------------------------------------------------
-- Row level security
-------------------------------------------------------------------------------
alter table public.profiles           enable row level security;
alter table public.courses            enable row level security;
alter table public.course_instructors enable row level security;
alter table public.materials          enable row level security;
alter table public.quizzes            enable row level security;
alter table public.questions          enable row level security;
alter table public.question_keys      enable row level security;
alter table public.attempts           enable row level security;
alter table public.timetable_entries  enable row level security;

-- Profiles: you see yourself; the admin sees everyone. Changes go through admin_update_user().
create policy profiles_read on public.profiles for select to authenticated
  using (id = auth.uid() or public.is_admin());

-- The course catalogue and the timetable are public.
create policy courses_read on public.courses for select using (true);
create policy courses_admin on public.courses for all to authenticated
  using (public.is_admin()) with check (public.is_admin());

create policy timetable_read on public.timetable_entries for select using (true);
create policy timetable_admin on public.timetable_entries for all to authenticated
  using (public.is_admin()) with check (public.is_admin());

create policy ci_read on public.course_instructors for select to authenticated
  using (instructor_id = auth.uid() or public.is_admin());
create policy ci_admin on public.course_instructors for all to authenticated
  using (public.is_admin()) with check (public.is_admin());

-- Lectures: approved accounts read; the course's staff write.
create policy materials_read on public.materials for select to authenticated
  using (public.is_approved());
create policy materials_write on public.materials for all to authenticated
  using (public.can_manage(course_id)) with check (public.can_manage(course_id));

create policy quizzes_read on public.quizzes for select to authenticated
  using (public.can_manage(course_id) or (published and public.is_approved()));
create policy quizzes_write on public.quizzes for all to authenticated
  using (public.can_manage(course_id)) with check (public.can_manage(course_id));

-- Students see questions only after they have started the quiz.
create policy questions_read on public.questions for select to authenticated
  using (
    public.can_manage(public.quiz_course(quiz_id))
    or (public.is_approved() and exists (
          select 1 from public.attempts a
          join public.quizzes z on z.id = a.quiz_id
          where a.quiz_id = questions.quiz_id and a.student_id = auth.uid() and z.published))
  );
create policy questions_write on public.questions for all to authenticated
  using (public.can_manage(public.quiz_course(quiz_id)))
  with check (public.can_manage(public.quiz_course(quiz_id)));

create policy keys_staff on public.question_keys for all to authenticated
  using (exists (select 1 from public.questions q where q.id = question_id
                 and public.can_manage(public.quiz_course(q.quiz_id))))
  with check (exists (select 1 from public.questions q where q.id = question_id
                      and public.can_manage(public.quiz_course(q.quiz_id))));

-- Attempts are created and marked only by the functions below.
create policy attempts_read on public.attempts for select to authenticated
  using ((student_id = auth.uid() and public.is_approved())
         or public.can_manage(public.quiz_course(quiz_id)));
create policy attempts_reset on public.attempts for delete to authenticated
  using (public.can_manage(public.quiz_course(quiz_id)));

-------------------------------------------------------------------------------
-- Quiz functions (the clock and the marking are on the server)
-------------------------------------------------------------------------------
create or replace function public.start_attempt(p_quiz uuid) returns jsonb
language plpgsql security definer set search_path = public as $$
declare q quizzes; a attempts; me profiles;
begin
  select * into me from profiles where id = auth.uid();
  if me.id is null or me.status <> 'approved' or me.role <> 'student' then
    raise exception 'Only approved students can take quizzes';
  end if;

  select * into a from attempts where quiz_id = p_quiz and student_id = me.id;
  if a.id is null then
    select * into q from quizzes where id = p_quiz and published;
    if q.id is null then raise exception 'This quiz is not available'; end if;
    if q.opens_at is not null and now() < q.opens_at then raise exception 'This quiz has not opened yet'; end if;
    if q.closes_at is not null and now() >= q.closes_at then raise exception 'This quiz has closed'; end if;
    if q.question_count = 0 then raise exception 'This quiz has no questions yet'; end if;

    insert into attempts (quiz_id, student_id, deadline)
    values (q.id, me.id,
            least(now() + make_interval(mins => q.duration_min),
                  coalesce(q.closes_at, 'infinity'::timestamptz)))
    on conflict (quiz_id, student_id) do nothing;
    select * into a from attempts where quiz_id = p_quiz and student_id = me.id;
  end if;

  return jsonb_build_object('attempt', to_jsonb(a), 'server_now', now());
end $$;

-- Internal: mark an attempt. Not callable from the website.
create or replace function public.grade_attempt(p_attempt uuid) returns void
language sql security definer set search_path = public as $$
  update attempts a set
    submitted_at = least(now(), a.deadline),
    score = coalesce((select sum(q.points) from questions q
                      join question_keys k on k.question_id = q.id
                      where q.quiz_id = a.quiz_id
                        and a.answers ->> q.id::text = k.correct_index::text), 0),
    max_score = coalesce((select sum(points) from questions where quiz_id = a.quiz_id), 0)
  where a.id = p_attempt and a.submitted_at is null
$$;

create or replace function public.save_answers(p_attempt uuid, p_answers jsonb) returns void
language plpgsql security definer set search_path = public as $$
begin
  if p_answers is null or jsonb_typeof(p_answers) <> 'object' or length(p_answers::text) > 20000 then
    raise exception 'Invalid answers';
  end if;
  update attempts set answers = p_answers
  where id = p_attempt and student_id = auth.uid() and submitted_at is null
    and now() <= deadline + interval '30 seconds' and public.is_approved();
end $$;

create or replace function public.submit_attempt(p_attempt uuid, p_answers jsonb) returns public.attempts
language plpgsql security definer set search_path = public as $$
declare a attempts;
begin
  select * into a from attempts where id = p_attempt and student_id = auth.uid() for update;
  if a.id is null or not public.is_approved() then raise exception 'Attempt not found'; end if;
  if a.submitted_at is null then
    -- After the deadline, only the answers saved in time are marked.
    perform public.save_answers(a.id, p_answers);
    perform public.grade_attempt(a.id);
  end if;
  select * into a from attempts where id = p_attempt;
  return a;
end $$;

-- Correct answers are released after submitting, and after the quiz closes if it has a closing time.
create or replace function public.attempt_review(p_attempt uuid)
returns table (question_id uuid, correct_index int, explanation text)
language sql stable security definer set search_path = public as $$
  select k.question_id, k.correct_index, k.explanation
  from attempts a
  join quizzes z on z.id = a.quiz_id
  join questions q on q.quiz_id = z.id
  join question_keys k on k.question_id = q.id
  where a.id = p_attempt and a.student_id = auth.uid() and public.is_approved()
    and a.submitted_at is not null
    and (z.closes_at is null or now() >= z.closes_at)
$$;

create or replace function public.quiz_results(p_quiz uuid)
returns table (attempt_id uuid, full_name text, student_no text, level int,
               started_at timestamptz, submitted_at timestamptz,
               score numeric, max_score numeric, answers jsonb)
language plpgsql security definer set search_path = public as $$
#variable_conflict use_column
begin
  if not public.can_manage(public.quiz_course(p_quiz)) then raise exception 'Not allowed'; end if;
  -- Close attempts whose time ran out without a submit.
  perform public.grade_attempt(id) from attempts
    where quiz_id = p_quiz and submitted_at is null and now() > deadline + interval '30 seconds';
  return query
    select a.id, p.full_name, p.student_no, p.level, a.started_at, a.submitted_at,
           a.score, a.max_score, a.answers
    from attempts a join profiles p on p.id = a.student_id
    where a.quiz_id = p_quiz
    order by p.full_name;
end $$;

-- Create or update a quiz with its questions in one step.
create or replace function public.save_quiz(p_quiz jsonb) returns uuid
language plpgsql security definer set search_path = public as $$
declare
  v_id     uuid := nullif(p_quiz->>'id', '')::uuid;
  v_course uuid := (p_quiz->>'course_id')::uuid;
  v_item   jsonb;
  v_q      uuid;
  v_pos    int := 0;
  v_has    boolean := p_quiz ? 'questions';
begin
  if not coalesce(public.can_manage(v_course), false) then raise exception 'You do not manage this course'; end if;

  if v_has and (jsonb_typeof(p_quiz->'questions') <> 'array'
                or jsonb_array_length(p_quiz->'questions') not between 1 and 200) then
    raise exception 'A quiz needs between 1 and 200 questions';
  end if;

  if v_id is null then
    if not v_has then raise exception 'A quiz needs at least one question'; end if;
    insert into quizzes (course_id, title, duration_min, opens_at, closes_at, published)
    values (v_course, p_quiz->>'title', (p_quiz->>'duration_min')::int,
            nullif(p_quiz->>'opens_at', '')::timestamptz,
            nullif(p_quiz->>'closes_at', '')::timestamptz,
            coalesce((p_quiz->>'published')::boolean, false))
    returning id into v_id;
  else
    if not exists (select 1 from quizzes where id = v_id and public.can_manage(course_id)) then
      raise exception 'Quiz not found';
    end if;
    if exists (select 1 from attempts where quiz_id = v_id) then
      if v_has then raise exception 'Questions cannot change after students have started'; end if;
      if exists (select 1 from quizzes where id = v_id and course_id <> v_course) then
        raise exception 'The course cannot change after students have started';
      end if;
    end if;
    update quizzes set
      course_id = v_course,
      title = p_quiz->>'title',
      duration_min = (p_quiz->>'duration_min')::int,
      opens_at = nullif(p_quiz->>'opens_at', '')::timestamptz,
      closes_at = nullif(p_quiz->>'closes_at', '')::timestamptz,
      published = coalesce((p_quiz->>'published')::boolean, false)
    where id = v_id;
  end if;

  if v_has then
    delete from questions where quiz_id = v_id;
    for v_item in select * from jsonb_array_elements(p_quiz->'questions') loop
      v_pos := v_pos + 1;
      if jsonb_typeof(v_item->'options') is distinct from 'array'
         or coalesce((v_item->>'correct_index')::int, -1) not between 0 and jsonb_array_length(v_item->'options') - 1
         or exists (select 1 from jsonb_array_elements_text(v_item->'options') o where length(trim(coalesce(o, ''))) = 0) then
        raise exception 'Question %: fill every option and mark the correct one', v_pos;
      end if;
      if nullif(v_item->>'image_path', '') is not null
         and not public.can_manage_path(v_item->>'image_path') then
        raise exception 'Question %: the picture does not belong to your course', v_pos;
      end if;
      insert into questions (quiz_id, position, prompt, options, points, image_path)
      values (v_id, v_pos, v_item->>'prompt', v_item->'options', coalesce((v_item->>'points')::int, 1),
              nullif(v_item->>'image_path', ''))
      returning id into v_q;
      insert into question_keys (question_id, correct_index, explanation)
      values (v_q, (v_item->>'correct_index')::int, coalesce(v_item->>'explanation', ''));
    end loop;
    update quizzes set
      question_count = v_pos,
      total_points = (select sum(points) from questions where quiz_id = v_id)
    where id = v_id;
  end if;

  return v_id;
end $$;

create or replace function public.admin_update_user(p_user uuid, p_changes jsonb) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not public.is_admin() then raise exception 'Only the admin can change accounts'; end if;
  if p_user = auth.uid() and (p_changes ? 'role' or p_changes ? 'status') then
    raise exception 'You cannot change your own role or status';
  end if;
  update profiles set
    full_name  = coalesce(p_changes->>'full_name', full_name),
    student_no = case when p_changes ? 'student_no' then nullif(p_changes->>'student_no', '') else student_no end,
    level      = case when p_changes ? 'level' then nullif(p_changes->>'level', '')::int else level end,
    role       = coalesce(p_changes->>'role', role),
    status     = coalesce(p_changes->>'status', status)
  where id = p_user;
end $$;

-------------------------------------------------------------------------------
-- Logins issued by the department: a login ID and a generated password.
-- Behind the scenes each ID is the address <id>@id.zoology.local.
-------------------------------------------------------------------------------
-- No i, l, o, 0 or 1, so passwords are easy to copy from paper.
create or replace function public.new_password() returns text
language sql volatile set search_path = public, extensions as $$
  select string_agg(substr('abcdefghjkmnpqrstuvwxyz23456789', get_byte(r.b, i) % 31 + 1, 1), '' order by i)
  from (select gen_random_bytes(10) as b) r, generate_series(0, 9) as i
$$;

-- Creates one active account and returns its password, or null if the ID exists.
-- Callable from the SQL Editor only; the website uses admin_create_logins().
create or replace function public.create_login(
  p_login text, p_name text, p_role text, p_student_no text default null, p_level int default null)
returns text
language plpgsql security definer set search_path = public, extensions as $$
declare
  v_id       uuid := gen_random_uuid();
  v_login    text := lower(trim(p_login));
  v_email    text;
  v_password text;
begin
  if v_login is null or v_login !~ '^[a-z0-9][a-z0-9._-]{1,39}$' then
    raise exception 'Login ID "%" must be 2 to 40 English letters, digits, dots or dashes', p_login;
  end if;
  v_email := v_login || '@id.zoology.local';
  if exists (select 1 from profiles where login_id = v_login)
     or exists (select 1 from auth.users where email = v_email) then
    return null;
  end if;
  v_password := public.new_password();

  -- The four empty strings matter: Supabase sign-in fails on NULL there.
  insert into auth.users (instance_id, id, aud, role, email, encrypted_password, email_confirmed_at,
    raw_app_meta_data, raw_user_meta_data, created_at, updated_at,
    confirmation_token, recovery_token, email_change, email_change_token_new)
  values ('00000000-0000-0000-0000-000000000000', v_id, 'authenticated', 'authenticated', v_email,
    crypt(v_password, gen_salt('bf', 10)), now(),
    '{"provider":"email","providers":["email"]}', jsonb_build_object('full_name', p_name), now(), now(),
    '', '', '', '');
  insert into auth.identities (id, user_id, provider_id, provider, identity_data, created_at, updated_at)
  values (gen_random_uuid(), v_id, v_id::text, 'email',
    jsonb_build_object('sub', v_id::text, 'email', v_email, 'email_verified', true), now(), now());

  update profiles set login_id = v_login, email = null, role = p_role, status = 'approved',
    student_no = p_student_no, level = p_level, must_change = true
  where id = v_id;
  return v_password;
end $$;

create or replace function public.admin_create_logins(p_list jsonb) returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  item       jsonb;
  v_password text;
  v_out      jsonb := '[]';
begin
  if not public.is_admin() then raise exception 'Only the admin can create logins'; end if;
  if jsonb_typeof(p_list) is distinct from 'array' or jsonb_array_length(p_list) not between 1 and 30 then
    raise exception 'Send between 1 and 30 people at a time';
  end if;
  for item in select * from jsonb_array_elements(p_list) loop
    if coalesce(item->>'role', '') not in ('student', 'instructor') then
      raise exception 'The role must be student or lecturer';
    end if;
    if length(trim(coalesce(item->>'full_name', ''))) = 0 then raise exception 'Every login needs a name'; end if;
    v_password := public.create_login(item->>'login_id', left(trim(item->>'full_name'), 120), item->>'role',
      left(nullif(item->>'student_no', ''), 40), nullif(item->>'level', '')::int);
    if v_password is not null then
      v_out := v_out || jsonb_build_object('login_id', lower(trim(item->>'login_id')),
        'full_name', trim(item->>'full_name'), 'password', v_password);
    end if;
  end loop;
  return v_out;
end $$;

create or replace function public.admin_reset_password(p_user uuid) returns text
language plpgsql security definer set search_path = public, extensions as $$
declare v_password text := public.new_password();
begin
  if not public.is_admin() then raise exception 'Only the admin can reset passwords'; end if;
  if p_user = auth.uid() then raise exception 'Change your own password under Account'; end if;
  update auth.users set encrypted_password = crypt(v_password, gen_salt('bf', 10)), updated_at = now()
  where id = p_user;
  if not found then raise exception 'Account not found'; end if;
  delete from auth.sessions where user_id = p_user;   -- sign the person out everywhere
  update profiles set must_change = true where id = p_user;
  return v_password;
end $$;

create or replace function public.password_changed() returns void
language sql security definer set search_path = public as $$
  update profiles set must_change = false where id = auth.uid()
$$;

-------------------------------------------------------------------------------
-- Pictures: staff photos (public) and quiz pictures (private)
-------------------------------------------------------------------------------
create or replace function public.can_have_photo() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from profiles
                 where id = auth.uid() and status = 'approved' and role in ('instructor','admin'))
$$;

create or replace function public.set_my_photo(p_path text) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not public.can_have_photo() then raise exception 'Only teaching staff can add a photo'; end if;
  if p_path is not null and split_part(p_path, '/', 1) <> auth.uid()::text then
    raise exception 'Invalid photo';
  end if;
  update profiles set photo_path = p_path where id = auth.uid();
end $$;

-- All that visitors learn about staff accounts: the login ID and the photo they uploaded.
create or replace function public.staff_photos() returns table (login_id text, photo_path text)
language sql stable security definer set search_path = public as $$
  select login_id, photo_path from profiles
  where status = 'approved' and role in ('instructor','admin')
    and login_id is not null and photo_path is not null
$$;

-- A student sees a quiz picture only after starting that quiz.
create or replace function public.can_see_quiz_image(p_path text) returns boolean
language sql stable security definer set search_path = public as $$
  select public.can_manage_path(p_path) or (public.is_approved() and exists (
    select 1 from questions q
    join attempts a on a.quiz_id = q.quiz_id
    join quizzes z on z.id = q.quiz_id
    where q.image_path = p_path and a.student_id = auth.uid() and z.published))
$$;

-------------------------------------------------------------------------------
-- What the website may call. Everything else is closed.
-------------------------------------------------------------------------------
grant usage on schema public to anon, authenticated;

revoke all on public.profiles, public.courses, public.course_instructors, public.materials,
              public.quizzes, public.questions, public.question_keys, public.attempts,
              public.timetable_entries from anon, authenticated;

grant select on public.courses, public.timetable_entries to anon;
grant select on public.profiles to authenticated;
grant select, insert, update, delete on public.courses, public.timetable_entries,
      public.course_instructors, public.materials, public.quizzes,
      public.questions, public.question_keys to authenticated;
grant select, delete on public.attempts to authenticated;

revoke execute on all functions in schema public from public, anon, authenticated;
grant execute on function
  public.is_approved(), public.is_admin(), public.can_manage(uuid), public.quiz_course(uuid),
  public.can_manage_path(text), public.start_attempt(uuid), public.save_answers(uuid, jsonb),
  public.submit_attempt(uuid, jsonb), public.attempt_review(uuid), public.quiz_results(uuid),
  public.save_quiz(jsonb), public.admin_update_user(uuid, jsonb),
  public.admin_create_logins(jsonb), public.admin_reset_password(uuid), public.password_changed(),
  public.can_have_photo(), public.set_my_photo(text), public.staff_photos(),
  public.can_see_quiz_image(text)
to authenticated;
grant execute on function public.staff_photos() to anon;

-------------------------------------------------------------------------------
-- Private storage for lecture files (files are stored as <course id>/<file name>)
-------------------------------------------------------------------------------
insert into storage.buckets (id, name, public, file_size_limit)
values ('materials', 'materials', false, 52428800)
on conflict (id) do nothing;

create policy zoo_materials_read on storage.objects for select to authenticated
  using (bucket_id = 'materials' and public.is_approved());
create policy zoo_materials_upload on storage.objects for insert to authenticated
  with check (bucket_id = 'materials' and public.can_manage_path(name));
create policy zoo_materials_delete on storage.objects for delete to authenticated
  using (bucket_id = 'materials' and public.can_manage_path(name));

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('quiz-images', 'quiz-images', false, 5242880, array['image/jpeg','image/png','image/webp']),
       ('photos', 'photos', true, 2097152, array['image/jpeg','image/png','image/webp'])
on conflict (id) do nothing;

create policy zoo_qimg_read on storage.objects for select to authenticated
  using (bucket_id = 'quiz-images' and public.can_see_quiz_image(name));
create policy zoo_qimg_upload on storage.objects for insert to authenticated
  with check (bucket_id = 'quiz-images' and public.can_manage_path(name));
create policy zoo_qimg_delete on storage.objects for delete to authenticated
  using (bucket_id = 'quiz-images' and public.can_manage_path(name));

-- Each staff member manages only their own folder in the photo bucket.
create policy zoo_photo_read on storage.objects for select to authenticated
  using (bucket_id = 'photos' and split_part(name, '/', 1) = auth.uid()::text);
create policy zoo_photo_upload on storage.objects for insert to authenticated
  with check (bucket_id = 'photos' and split_part(name, '/', 1) = auth.uid()::text and public.can_have_photo());
create policy zoo_photo_delete on storage.objects for delete to authenticated
  using (bucket_id = 'photos' and split_part(name, '/', 1) = auth.uid()::text);
