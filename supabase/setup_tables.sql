-- 拾页图书馆 · Supabase 账号与业务后端
-- 在 Supabase Dashboard → SQL Editor 中整体运行一次（以项目 owner/postgres 身份）。
-- 设计：静态前端只持 publishable key，所有表启用 RLS 且不直接对外开放；
-- 业务只通过 security definer RPC 访问，账号密码使用 bcrypt（pgcrypto）。
-- 首次种子：30 本书、6 位读者、20 条借阅；
-- 管理员：admin（运行前将种子中的 CHANGE_ME_ADMIN_PASSWORD 替换为强密码；首次登录后请立即修改）
-- 读者账号：由读者自行注册，或由馆员在读者管理中开通

create extension if not exists pgcrypto with schema extensions;

-- ---------------------------------------------------------------------------
-- 1. 表
-- ---------------------------------------------------------------------------
create table if not exists public.lib_readers (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  student_id text not null unique,
  phone text not null,
  created_at timestamptz not null default now()
);

create table if not exists public.lib_accounts (
  id uuid primary key default gen_random_uuid(),
  username text not null unique,
  password_hash text not null,
  role text not null,
  reader_id uuid unique references public.lib_readers (id) on delete cascade,
  disabled boolean not null default false,
  created_at timestamptz not null default now(),
  constraint lib_accounts_role_check check (role in ('reader', 'admin')),
  constraint lib_accounts_reader_check check (
    (role = 'reader' and reader_id is not null)
    or (role = 'admin' and reader_id is null)
  )
);

create table if not exists public.lib_sessions (
  token_hash text primary key,
  account_id uuid not null references public.lib_accounts (id) on delete cascade,
  created_at timestamptz not null default now(),
  expires_at timestamptz not null,
  revoked_at timestamptz
);
create index if not exists lib_sessions_account_idx on public.lib_sessions (account_id);

create table if not exists public.lib_auth_attempts (
  bucket_key text primary key,
  window_started_at timestamptz not null,
  attempts integer not null
);

create table if not exists public.lib_books (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  author text not null,
  isbn text not null unique,
  category text not null,
  publisher text not null,
  total_copies integer not null,
  borrowed_count integer not null default 0,
  cover_color text not null,
  summary text not null default '',
  active boolean not null default true,
  created_at timestamptz not null default now(),
  constraint lib_books_copies_check check (
    total_copies >= 1 and borrowed_count >= 0 and borrowed_count <= total_copies
  )
);

create table if not exists public.lib_loans (
  id uuid primary key default gen_random_uuid(),
  seed_key text,
  reader_id uuid not null references public.lib_readers (id) on delete cascade,
  book_id uuid not null references public.lib_books (id) on delete cascade,
  borrow_date date not null,
  due_date date not null,
  return_date date,
  status text not null,
  created_at timestamptz not null default now(),
  constraint lib_loans_status_check check (status in ('borrowed', 'returned'))
);
alter table public.lib_loans add column if not exists seed_key text;
create unique index if not exists lib_loans_seed_key_idx on public.lib_loans (seed_key);
create unique index if not exists lib_active_loan_unique
  on public.lib_loans (reader_id, book_id) where status = 'borrowed';
create index if not exists lib_loans_reader_idx on public.lib_loans (reader_id, status);
create index if not exists lib_loans_book_idx on public.lib_loans (book_id, status);

-- ---------------------------------------------------------------------------
-- 2. 锁定表：RLS 开启且不建策略；撤销 anon/authenticated 的表权限
-- ---------------------------------------------------------------------------
alter table public.lib_readers enable row level security;
alter table public.lib_accounts enable row level security;
alter table public.lib_sessions enable row level security;
alter table public.lib_auth_attempts enable row level security;
alter table public.lib_books enable row level security;
alter table public.lib_loans enable row level security;

revoke all on table public.lib_readers from anon, authenticated;
revoke all on table public.lib_accounts from anon, authenticated;
revoke all on table public.lib_sessions from anon, authenticated;
revoke all on table public.lib_auth_attempts from anon, authenticated;
revoke all on table public.lib_books from anon, authenticated;
revoke all on table public.lib_loans from anon, authenticated;

grant usage on schema public to anon;

-- ---------------------------------------------------------------------------
