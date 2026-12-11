-- =====================================================================
-- 423 City (kfcman.link/423city) - Supabase Free Tier DB Schema
-- Supabase 대시보드 > SQL Editor에 전체 복사 후 Run(실행)하세요.
-- =====================================================================

-- 1. 교사 계정 테이블
create table if not exists public.teachers (
  id text primary key,
  username text unique not null,
  password_hash text not null,
  display_name text not null,
  school_name text not null default '초등학교',
  created_at timestamptz not null default now()
);

-- 2. 학급(교실) 테이블 (학급 설정·미션 제출물·선거 포스터·투표)
create table if not exists public.classrooms (
  class_code text primary key,
  class_name text not null,
  teacher_id text not null references public.teachers(id) on delete cascade,
  teacher_name text not null,
  max_students integer not null default 25 check (max_students between 1 and 40),
  auth_mode text not null default 'pure' check (auth_mode in ('pure', 'device_bind', 'icon_pin')),
  config_json jsonb not null,
  submissions_json jsonb not null default '[]'::jsonb,
  posters_json jsonb not null default '[]'::jsonb,
  votes_json jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- 3. 학생별 상태 테이블 (번호별 행 분리로 30명 동시 접속 시 덮어쓰기 충돌 방지)
create table if not exists public.classroom_students (
  class_code text not null references public.classrooms(class_code) on delete cascade,
  student_number integer not null check (student_number between 1 and 40),
  student_json jsonb not null,
  updated_at timestamptz not null default now(),
  primary key (class_code, student_number)
);

create index if not exists idx_classrooms_teacher_id on public.classrooms(teacher_id);
create index if not exists idx_classroom_students_class_code on public.classroom_students(class_code);

-- 4. RLS(Row Level Security) 활성화 및 앱 접근 정책
-- (학생 개인정보를 수집하지 않는 번호 로그인 전용 교육 플랫폼용 공개 anon 정책)
alter table public.teachers enable row level security;
alter table public.classrooms enable row level security;
alter table public.classroom_students enable row level security;

drop policy if exists "allow_all_teachers" on public.teachers;
create policy "allow_all_teachers"
  on public.teachers for all
  to anon, authenticated
  using (true)
  with check (true);

drop policy if exists "allow_all_classrooms" on public.classrooms;
create policy "allow_all_classrooms"
  on public.classrooms for all
  to anon, authenticated
  using (true)
  with check (true);

drop policy if exists "allow_all_classroom_students" on public.classroom_students;
create policy "allow_all_classroom_students"
  on public.classroom_students for all
  to anon, authenticated
  using (true)
  with check (true);

-- 5. Supabase Realtime 활성화 (교실 30대 기기 실시간 동기화)
do $$
begin
  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime'
      and schemaname = 'public'
      and tablename = 'classrooms'
  ) then
    alter publication supabase_realtime add table public.classrooms;
  end if;

  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime'
      and schemaname = 'public'
      and tablename = 'classroom_students'
  ) then
    alter publication supabase_realtime add table public.classroom_students;
  end if;
end $$;
