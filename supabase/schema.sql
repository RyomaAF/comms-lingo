-- Comms Lingo: 学習記録をサーバーに保存するための表と権限（Supabase の SQL Editor で1回だけ実行する）
-- progress : 1人1行。data にアプリの記録（端末の localStorage と同じ中身）を丸ごと入れる
-- staff    : 全員の progress を読めるスタッフ。ここに入れた人だけが「メンバーの進み具合」を見られる

create table if not exists public.progress (
  user_id uuid primary key default auth.uid() references auth.users (id) on delete cascade,
  name text not null default '',
  data jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now()
);

create table if not exists public.staff (
  user_id uuid primary key references auth.users (id) on delete cascade
);

alter table public.progress enable row level security;
alter table public.staff enable row level security;

-- 自分がスタッフかどうか（staff 表そのものは本人の行しか読めないので、関数で判定する）
create or replace function public.is_staff()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (select 1 from public.staff where user_id = auth.uid())
$$;
revoke execute on function public.is_staff() from public, anon;
grant execute on function public.is_staff() to authenticated;

-- 自分の記録は読み書きできる。スタッフは全員の記録を読める（書き換えはできない）
drop policy if exists "progress: read own or staff" on public.progress;
create policy "progress: read own or staff" on public.progress
  for select to authenticated
  using (user_id = (select auth.uid()) or (select public.is_staff()));

drop policy if exists "progress: insert own" on public.progress;
create policy "progress: insert own" on public.progress
  for insert to authenticated
  with check (user_id = (select auth.uid()));

drop policy if exists "progress: update own" on public.progress;
create policy "progress: update own" on public.progress
  for update to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));

drop policy if exists "staff: read own row" on public.staff;
create policy "staff: read own row" on public.staff
  for select to authenticated
  using (user_id = (select auth.uid()));

-- ログインしていない人（anon）には何も渡さない
revoke all on public.progress from anon;
revoke all on public.staff from anon;
grant select, insert, update on public.progress to authenticated;
grant select on public.staff to authenticated;
