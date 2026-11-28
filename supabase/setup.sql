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
-- 3. 内部辅助函数
-- ---------------------------------------------------------------------------
create or replace function public.lib_today()
returns date language sql stable security definer
set search_path = public, extensions
as $$
  select (now() at time zone 'Asia/Shanghai')::date;
$$;

create or replace function public.lib_error(p_code text, p_message text)
returns jsonb language sql immutable
as $$
  select jsonb_build_object('ok', false, 'code', p_code, 'message', p_message);
$$;

create or replace function public.lib_hash_password(p_password text)
returns text language sql volatile security definer
set search_path = public, extensions
as $$
  select crypt(p_password, gen_salt('bf', 10));
$$;

create or replace function public.lib_verify_password(p_password text, p_hash text)
returns boolean language sql volatile security definer
set search_path = public, extensions
as $$
  select coalesce(p_hash = crypt(p_password, p_hash), false);
$$;

create or replace function public.lib_token_hash(p_token text)
returns text language sql immutable security definer
set search_path = public, extensions
as $$
  select encode(digest(p_token, 'sha256'), 'hex');
$$;

create or replace function public.lib_new_token()
returns text language sql volatile security definer
set search_path = public, extensions
as $$
  select encode(gen_random_bytes(24), 'hex');
$$;

create or replace function public.lib_new_session(p_account_id uuid)
returns text language plpgsql volatile security definer
set search_path = public, extensions
as $$
declare
  v_token text := public.lib_new_token();
begin
  insert into public.lib_sessions (token_hash, account_id, expires_at)
  values (public.lib_token_hash(v_token), p_account_id, now() + interval '7 days');
  return v_token;
end;
$$;

create or replace function public.lib_session_account(p_token text)
returns uuid language plpgsql stable security definer
set search_path = public, extensions
as $$
declare
  v_account_id uuid;
begin
  if p_token is null or p_token !~ '^[0-9a-f]{48}$' then
    return null;
  end if;
  select s.account_id into v_account_id
  from public.lib_sessions s
  join public.lib_accounts a on a.id = s.account_id
  where s.token_hash = public.lib_token_hash(p_token)
    and s.revoked_at is null
    and s.expires_at > now()
    and a.disabled = false
  limit 1;
  return v_account_id;
end;
$$;

create or replace function public.lib_take_attempt(
  p_bucket text,
  p_limit integer,
  p_window interval
)
returns jsonb language plpgsql volatile security definer
set search_path = public, extensions
as $$
declare
  v_attempts integer;
  v_started timestamptz;
  v_retry integer;
begin
  insert into public.lib_auth_attempts as a (bucket_key, window_started_at, attempts)
  values (p_bucket, now(), 1)
  on conflict (bucket_key) do update
    set window_started_at = case
          when a.window_started_at < now() - p_window then now()
          else a.window_started_at
        end,
        attempts = case
          when a.window_started_at < now() - p_window then 1
          else a.attempts + 1
        end
  returning a.attempts, a.window_started_at into v_attempts, v_started;
  if v_attempts > p_limit then
    v_retry := greatest(1, ceil(extract(epoch from (v_started + p_window - now())))::integer);
    return jsonb_build_object('allowed', false, 'retry_after_seconds', v_retry);
  end if;
  return jsonb_build_object('allowed', true);
end;
$$;

create or replace function public.lib_state(p_account_id uuid)
returns jsonb language plpgsql stable security definer
set search_path = public, extensions
as $$
declare
  v_account_id uuid := p_account_id;
  v_role text;
  v_reader_id uuid;
  v_username text;
  v_name text;
  v_student_id text;
  v_phone text;
  v_user jsonb;
  v_books jsonb;
  v_readers jsonb := '[]'::jsonb;
  v_loans jsonb := '[]'::jsonb;
begin
  if v_account_id is not null then
    select a.role, a.reader_id, a.username, r.name, r.student_id, r.phone
      into v_role, v_reader_id, v_username, v_name, v_student_id, v_phone
    from public.lib_accounts a
    left join public.lib_readers r on r.id = a.reader_id
    where a.id = v_account_id and a.disabled = false;
    if v_role is null then
      v_account_id := null;
    end if;
  end if;

  select coalesce(
    jsonb_agg(
      jsonb_build_object(
        'id', b.id,
        'title', b.title,
        'author', b.author,
        'isbn', b.isbn,
        'category', b.category,
        'publisher', b.publisher,
        'totalCopies', b.total_copies,
        'availableCopies', b.total_copies - b.borrowed_count,
        'coverColor', b.cover_color,
        'summary', b.summary,
        'active', b.active
      ) order by b.created_at, b.title
    ),
    '[]'::jsonb
  )
  into v_books
  from public.lib_books b
  where v_account_id is not null or b.active;

  if v_account_id is not null then
    v_user := jsonb_build_object(
      'id', v_account_id,
      'username', v_username,
      'role', v_role,
      'readerId', v_reader_id,
      'name', coalesce(v_name, '馆员'),
      'studentId', v_student_id,
      'phone', v_phone
    );

    if v_role = 'admin' then
      select coalesce(
        jsonb_agg(
          jsonb_build_object(
            'id', r.id,
            'name', r.name,
            'studentId', r.student_id,
            'phone', r.phone,
            'username', a.username,
            'accountId', a.id,
            'accountDisabled', coalesce(a.disabled, false),
            'activeLoanCount', (
              select count(*)::integer
              from public.lib_loans l
              where l.reader_id = r.id and l.status = 'borrowed'
            )
          ) order by r.created_at, r.name
        ),
        '[]'::jsonb
      )
      into v_readers
      from public.lib_readers r
      left join public.lib_accounts a on a.reader_id = r.id;

      select coalesce(
        jsonb_agg(
          jsonb_build_object(
            'id', l.id,
            'readerId', l.reader_id,
            'bookId', l.book_id,
            'borrowDate', to_char(l.borrow_date, 'YYYY-MM-DD'),
            'dueDate', to_char(l.due_date, 'YYYY-MM-DD'),
            'returnDate', case when l.return_date is null then null else to_char(l.return_date, 'YYYY-MM-DD') end,
            'status', l.status
          ) order by l.created_at desc
        ),
        '[]'::jsonb
      )
      into v_loans
      from public.lib_loans l;

    elsif v_role = 'reader' and v_reader_id is not null then
      select coalesce(
        jsonb_agg(
          jsonb_build_object(
            'id', l.id,
            'readerId', l.reader_id,
            'bookId', l.book_id,
            'borrowDate', to_char(l.borrow_date, 'YYYY-MM-DD'),
            'dueDate', to_char(l.due_date, 'YYYY-MM-DD'),
            'returnDate', case when l.return_date is null then null else to_char(l.return_date, 'YYYY-MM-DD') end,
            'status', l.status
          ) order by l.created_at desc
        ),
        '[]'::jsonb
      )
      into v_loans
      from public.lib_loans l
      where l.reader_id = v_reader_id;
    end if;
  end if;

  return jsonb_build_object(
    'ok', true,
    'user', v_user,
    'books', v_books,
    'readers', v_readers,
    'loans', v_loans,
    'serverToday', to_char(public.lib_today(), 'YYYY-MM-DD')
  );
end;
$$;

create or replace function public.lib_borrow_record(p_reader_id uuid, p_book_id uuid)
returns jsonb language plpgsql volatile security definer
set search_path = public, extensions
as $$
declare
  v_reader public.lib_readers%rowtype;
  v_book public.lib_books%rowtype;
  v_active integer;
  v_due date;
  v_loan_id uuid;
begin
  select * into v_reader from public.lib_readers where id = p_reader_id for update;
  if not found then
    return public.lib_error('reader_not_found', '读者不存在。');
  end if;

  select count(*)::integer into v_active
  from public.lib_loans
  where reader_id = p_reader_id and status = 'borrowed';
  if v_active >= 5 then
    return public.lib_error('loan_limit', '每位读者最多同时借阅 5 本，请先归还一本。');
  end if;

  select * into v_book from public.lib_books where id = p_book_id for update;
  if not found then
    return public.lib_error('book_not_found', '图书不存在。');
  end if;
  if not v_book.active then
    return public.lib_error('book_inactive', '这本书已下架，暂不可借。');
  end if;
  if exists (
    select 1 from public.lib_loans
    where reader_id = p_reader_id and book_id = p_book_id and status = 'borrowed'
  ) then
    return public.lib_error('duplicate_loan', '该读者正在借阅这本书。');
  end if;
  if v_book.borrowed_count >= v_book.total_copies then
    return public.lib_error('no_copies', '这本书暂时没有可借馆藏。');
  end if;

  v_due := public.lib_today() + 30;
  insert into public.lib_loans (reader_id, book_id, borrow_date, due_date, status)
  values (p_reader_id, p_book_id, public.lib_today(), v_due, 'borrowed')
  returning id into v_loan_id;

  update public.lib_books
  set borrowed_count = borrowed_count + 1
  where id = p_book_id;

  return jsonb_build_object(
    'ok', true,
    'loanId', v_loan_id,
    'message', format(
      '借阅成功，应于 %s 前归还。',
      to_char(v_due, 'YYYY"年"FMMM"月"FMDD"日"')
    )
  );
end;
$$;

create or replace function public.lib_return_record(p_loan_id uuid)
returns jsonb language plpgsql volatile security definer
set search_path = public, extensions
as $$
declare
  v_loan public.lib_loans%rowtype;
begin
  select * into v_loan from public.lib_loans where id = p_loan_id for update;
  if not found then
    return public.lib_error('loan_not_found', '借阅记录不存在。');
  end if;
  if v_loan.status = 'returned' then
    return public.lib_error('already_returned', '这本书已经归还过了。');
  end if;

  update public.lib_loans
  set status = 'returned', return_date = public.lib_today()
  where id = p_loan_id;

  update public.lib_books
  set borrowed_count = greatest(0, borrowed_count - 1)
  where id = v_loan.book_id;

  return jsonb_build_object('ok', true, 'message', '图书已归还，馆藏数量已恢复。');
end;
$$;

-- ---------------------------------------------------------------------------
-- 4. 对外 RPC：认证
-- ---------------------------------------------------------------------------
create or replace function public.api_bootstrap(p_token text)
returns jsonb language plpgsql stable security definer
set search_path = public, extensions
as $$
begin
  return public.lib_state(public.lib_session_account(p_token));
end;
$$;

create or replace function public.api_login(p_username text, p_password text)
returns jsonb language plpgsql volatile security definer
set search_path = public, extensions
as $$
declare
  v_username text := lower(btrim(coalesce(p_username, '')));
  v_limit jsonb;
  v_row public.lib_accounts%rowtype;
  v_token text;
begin
  if v_username = '' or length(v_username) > 32 then
    return public.lib_error('invalid_credentials', '学号或密码错误。');
  end if;
  v_limit := public.lib_take_attempt('login:' || v_username, 10, interval '15 minutes');
  if not coalesce((v_limit->>'allowed')::boolean, false) then
    return public.lib_error('rate_limited', '尝试过于频繁，请稍后再试。');
  end if;
  if p_password is null or char_length(p_password) < 1 or octet_length(p_password) > 72 then
    return public.lib_error('invalid_credentials', '学号或密码错误。');
  end if;

  select * into v_row from public.lib_accounts where username = v_username limit 1;
  if not found then
    perform public.lib_hash_password(p_password);
    return public.lib_error('invalid_credentials', '学号或密码错误。');
  end if;
  if v_row.disabled then
    return public.lib_error('account_disabled', '该账号已停用，请联系馆员。');
  end if;
  if not public.lib_verify_password(p_password, v_row.password_hash) then
    return public.lib_error('invalid_credentials', '学号或密码错误。');
  end if;

  v_token := public.lib_new_session(v_row.id);
  return jsonb_build_object(
    'ok', true,
    'token', v_token,
    'message', '登录成功。',
    'state', public.lib_state(v_row.id)
  );
end;
$$;

create or replace function public.api_register(
  p_password text,
  p_name text,
  p_student_id text,
  p_phone text
)
returns jsonb language plpgsql volatile security definer
set search_path = public, extensions
as $$
declare
  v_student text := lower(btrim(coalesce(p_student_id, '')));
  v_name text := btrim(coalesce(p_name, ''));
  v_phone text := btrim(coalesce(p_phone, ''));
  v_limit jsonb;
  v_reader_id uuid;
  v_account_id uuid;
  v_token text;
begin
  if v_student !~ '^[a-z0-9]{4,20}$' then
    return public.lib_error('invalid_input', '学号需为 4-20 位字母或数字。');
  end if;
  if v_name = '' or char_length(v_name) > 40 then
    return public.lib_error('invalid_input', '请填写姓名（不超过 40 字）。');
  end if;
  if v_phone !~ '^[0-9]{6,20}$' then
    return public.lib_error('invalid_input', '请填写有效的联系电话。');
  end if;
  if p_password is null or char_length(p_password) < 8 or octet_length(p_password) > 72 then
    return public.lib_error('invalid_password', '密码需为 8-72 个字节。');
  end if;

  v_limit := public.lib_take_attempt('register:' || v_student, 5, interval '1 hour');
  if not coalesce((v_limit->>'allowed')::boolean, false) then
    return public.lib_error('rate_limited', '注册尝试过于频繁，请稍后再试。');
  end if;

  if exists (select 1 from public.lib_readers where student_id = v_student) then
    return public.lib_error('reader_exists', '该学号已有读者档案，请联系馆员开通账号。');
  end if;
  if exists (select 1 from public.lib_accounts where username = v_student) then
    return public.lib_error('reader_exists', '该学号已被注册，请直接登录。');
  end if;

  begin
    insert into public.lib_readers (name, student_id, phone)
    values (v_name, v_student, v_phone)
    returning id into v_reader_id;

    insert into public.lib_accounts (username, password_hash, role, reader_id)
    values (v_student, public.lib_hash_password(p_password), 'reader', v_reader_id)
    returning id into v_account_id;
  exception when unique_violation then
    return public.lib_error('reader_exists', '该学号已被注册，请直接登录。');
  end;

  v_token := public.lib_new_session(v_account_id);
  return jsonb_build_object(
    'ok', true,
    'token', v_token,
    'message', '注册成功，欢迎来到拾页图书馆。',
    'state', public.lib_state(v_account_id)
  );
end;
$$;

create or replace function public.api_logout(p_token text)
returns jsonb language plpgsql volatile security definer
set search_path = public, extensions
as $$
begin
  if p_token is not null and p_token ~ '^[0-9a-f]{48}$' then
    update public.lib_sessions
    set revoked_at = now()
    where token_hash = public.lib_token_hash(p_token) and revoked_at is null;
  end if;
  return jsonb_build_object('ok', true, 'message', '已退出登录。');
end;
$$;

create or replace function public.api_change_password(
  p_token text,
  p_current_password text,
  p_new_password text
)
returns jsonb language plpgsql volatile security definer
set search_path = public, extensions
as $$
declare
  v_account_id uuid := public.lib_session_account(p_token);
  v_row public.lib_accounts%rowtype;
  v_token text;
begin
  if v_account_id is null then
    return public.lib_error('login_required', '请先登录。');
  end if;
  if p_current_password is null or p_new_password is null
     or char_length(p_new_password) < 8 or octet_length(p_new_password) > 72 then
    return public.lib_error('invalid_password', '新密码需为 8-72 个字节。');
  end if;
  select * into v_row from public.lib_accounts where id = v_account_id;
  if not found or not public.lib_verify_password(p_current_password, v_row.password_hash) then
    return public.lib_error('invalid_credentials', '当前密码不正确。');
  end if;

  update public.lib_accounts
  set password_hash = public.lib_hash_password(p_new_password)
  where id = v_account_id;
  update public.lib_sessions
  set revoked_at = now()
  where account_id = v_account_id and revoked_at is null;

  v_token := public.lib_new_session(v_account_id);
  return jsonb_build_object(
    'ok', true,
    'token', v_token,
    'message', '密码已更新。',
    'state', public.lib_state(v_account_id)
  );
end;
$$;

create or replace function public.api_update_profile(p_token text, p_name text, p_phone text)
returns jsonb language plpgsql volatile security definer
set search_path = public, extensions
as $$
declare
  v_account_id uuid := public.lib_session_account(p_token);
  v_role text;
  v_reader_id uuid;
  v_name text := btrim(coalesce(p_name, ''));
  v_phone text := btrim(coalesce(p_phone, ''));
begin
  if v_account_id is null then
    return public.lib_error('login_required', '请先登录。');
  end if;
  select role, reader_id into v_role, v_reader_id
  from public.lib_accounts where id = v_account_id;
  if v_role is distinct from 'reader' or v_reader_id is null then
    return public.lib_error('forbidden', '该操作需要读者账号。');
  end if;
  if v_name = '' or char_length(v_name) > 40 then
    return public.lib_error('invalid_input', '请填写姓名（不超过 40 字）。');
  end if;
  if v_phone !~ '^[0-9]{6,20}$' then
    return public.lib_error('invalid_input', '请填写有效的联系电话。');
  end if;

  update public.lib_readers set name = v_name, phone = v_phone where id = v_reader_id;
  return jsonb_build_object(
    'ok', true,
    'message', '资料已更新。',
    'state', public.lib_state(v_account_id)
  );
end;
$$;

-- ---------------------------------------------------------------------------
-- 5. 对外 RPC：读者借还
-- ---------------------------------------------------------------------------
create or replace function public.api_borrow(p_token text, p_book_id uuid)
returns jsonb language plpgsql volatile security definer
set search_path = public, extensions
as $$
declare
  v_account_id uuid := public.lib_session_account(p_token);
  v_role text;
  v_reader_id uuid;
  v_result jsonb;
begin
  if v_account_id is null then
    return public.lib_error('login_required', '请先登录读者账号。');
  end if;
  select role, reader_id into v_role, v_reader_id
  from public.lib_accounts where id = v_account_id;
  if v_role is distinct from 'reader' or v_reader_id is null then
    return public.lib_error('forbidden', '请使用读者账号借阅图书。');
  end if;

  v_result := public.lib_borrow_record(v_reader_id, p_book_id);
  if not coalesce((v_result->>'ok')::boolean, false) then
    return v_result;
  end if;
  return jsonb_build_object(
    'ok', true,
    'message', v_result->>'message',
    'state', public.lib_state(v_account_id)
  );
end;
$$;

create or replace function public.api_return(p_token text, p_loan_id uuid)
returns jsonb language plpgsql volatile security definer
set search_path = public, extensions
as $$
declare
  v_account_id uuid := public.lib_session_account(p_token);
  v_role text;
  v_reader_id uuid;
  v_loan_reader uuid;
  v_result jsonb;
begin
  if v_account_id is null then
    return public.lib_error('login_required', '请先登录。');
  end if;
  select role, reader_id into v_role, v_reader_id
  from public.lib_accounts where id = v_account_id;

  select reader_id into v_loan_reader from public.lib_loans where id = p_loan_id;
  if not found then
    return public.lib_error('loan_not_found', '借阅记录不存在。');
  end if;
  if v_role = 'reader' and v_loan_reader <> v_reader_id then
    return public.lib_error('forbidden', '不能归还其他读者的借阅。');
  end if;
  if v_role not in ('reader', 'admin') then
    return public.lib_error('forbidden', '没有归还权限。');
  end if;

  v_result := public.lib_return_record(p_loan_id);
  if not coalesce((v_result->>'ok')::boolean, false) then
    return v_result;
  end if;
  return jsonb_build_object(
    'ok', true,
    'message', v_result->>'message',
    'state', public.lib_state(v_account_id)
  );
end;
$$;

-- ---------------------------------------------------------------------------
-- 6. 对外 RPC：管理员
-- ---------------------------------------------------------------------------
create or replace function public.api_admin_add_book(
  p_token text,
  p_title text,
  p_author text,
  p_isbn text,
  p_category text,
  p_publisher text,
  p_total integer,
  p_cover_color text,
  p_summary text
)
returns jsonb language plpgsql volatile security definer
set search_path = public, extensions
as $$
declare
  v_admin uuid := public.lib_session_account(p_token);
  v_title text := btrim(coalesce(p_title, ''));
  v_author text := btrim(coalesce(p_author, ''));
  v_isbn text := btrim(coalesce(p_isbn, ''));
  v_category text := btrim(coalesce(p_category, ''));
  v_publisher text := btrim(coalesce(p_publisher, ''));
  v_cover text := btrim(coalesce(p_cover_color, ''));
  v_summary text := btrim(coalesce(p_summary, ''));
  v_id uuid;
begin
  if v_admin is null then
    return public.lib_error('login_required', '请先登录馆员账号。');
  end if;
  if not exists (
    select 1 from public.lib_accounts where id = v_admin and role = 'admin' and disabled = false
  ) then
    return public.lib_error('forbidden', '需要馆员权限。');
  end if;
  if v_title = '' or char_length(v_title) > 100 or v_author = '' or char_length(v_author) > 100 then
    return public.lib_error('invalid_input', '请填写书名与作者。');
  end if;
  if v_isbn !~ '^[0-9]{10,13}$' then
    return public.lib_error('invalid_input', 'ISBN 需为 10-13 位数字。');
  end if;
  if v_category not in ('文学', '计算机', '历史', '艺术', '科学', '哲学') then
    return public.lib_error('invalid_input', '请选择有效分类。');
  end if;
  if v_publisher = '' or char_length(v_publisher) > 100 or char_length(v_summary) > 1000 then
    return public.lib_error('invalid_input', '请检查出版社或简介长度。');
  end if;
  if p_total is null or p_total < 1 or p_total > 999 then
    return public.lib_error('invalid_input', '馆藏总数需在 1-999 之间。');
  end if;
  if v_cover = '' or char_length(v_cover) > 20 then
    return public.lib_error('invalid_input', '请选择封面色块。');
  end if;

  insert into public.lib_books (
    title, author, isbn, category, publisher, total_copies, borrowed_count,
    cover_color, summary, active
  )
  values (
    v_title, v_author, v_isbn, v_category, v_publisher, p_total, 0,
    v_cover, v_summary, true
  )
  on conflict (isbn) do nothing
  returning id into v_id;

  if v_id is null then
    return public.lib_error('isbn_exists', '该 ISBN 已存在。');
  end if;
  return jsonb_build_object(
    'ok', true,
    'message', format('《%s》已加入馆藏。', v_title),
    'state', public.lib_state(v_admin)
  );
end;
$$;

create or replace function public.api_admin_update_book(
  p_token text,
  p_id uuid,
  p_title text,
  p_author text,
  p_isbn text,
  p_category text,
  p_publisher text,
  p_total integer,
  p_cover_color text,
  p_summary text
)
returns jsonb language plpgsql volatile security definer
set search_path = public, extensions
as $$
declare
  v_admin uuid := public.lib_session_account(p_token);
  v_book public.lib_books%rowtype;
  v_title text := btrim(coalesce(p_title, ''));
  v_author text := btrim(coalesce(p_author, ''));
  v_isbn text := btrim(coalesce(p_isbn, ''));
  v_category text := btrim(coalesce(p_category, ''));
  v_publisher text := btrim(coalesce(p_publisher, ''));
  v_cover text := btrim(coalesce(p_cover_color, ''));
  v_summary text := btrim(coalesce(p_summary, ''));
begin
  if v_admin is null then
    return public.lib_error('login_required', '请先登录馆员账号。');
  end if;
  if not exists (
    select 1 from public.lib_accounts where id = v_admin and role = 'admin' and disabled = false
  ) then
    return public.lib_error('forbidden', '需要馆员权限。');
  end if;
  select * into v_book from public.lib_books where id = p_id for update;
  if not found then
    return public.lib_error('book_not_found', '图书不存在。');
  end if;
  if v_title = '' or char_length(v_title) > 100 or v_author = '' or char_length(v_author) > 100 then
    return public.lib_error('invalid_input', '请填写书名与作者。');
  end if;
  if v_isbn !~ '^[0-9]{10,13}$' then
    return public.lib_error('invalid_input', 'ISBN 需为 10-13 位数字。');
  end if;
  if v_category not in ('文学', '计算机', '历史', '艺术', '科学', '哲学') then
    return public.lib_error('invalid_input', '请选择有效分类。');
  end if;
  if v_publisher = '' or char_length(v_publisher) > 100 or char_length(v_summary) > 1000 then
    return public.lib_error('invalid_input', '请检查出版社或简介长度。');
  end if;
  if p_total is null or p_total < v_book.borrowed_count or p_total > 999 then
    return public.lib_error('stock_too_low', format('馆藏总数不能少于当前在借的 %s 本。', v_book.borrowed_count));
  end if;
  if exists (select 1 from public.lib_books where isbn = v_isbn and id <> p_id) then
    return public.lib_error('isbn_exists', '该 ISBN 已被其他图书使用。');
  end if;
  if v_cover = '' or char_length(v_cover) > 20 then
    return public.lib_error('invalid_input', '请选择封面色块。');
  end if;

  update public.lib_books
  set title = v_title,
      author = v_author,
      isbn = v_isbn,
      category = v_category,
      publisher = v_publisher,
      total_copies = p_total,
      cover_color = v_cover,
      summary = v_summary
  where id = p_id;

  return jsonb_build_object(
    'ok', true,
    'message', format('《%s》信息已更新。', v_title),
    'state', public.lib_state(v_admin)
  );
end;
$$;

create or replace function public.api_admin_toggle_book(p_token text, p_id uuid)
returns jsonb language plpgsql volatile security definer
set search_path = public, extensions
as $$
declare
  v_admin uuid := public.lib_session_account(p_token);
  v_book public.lib_books%rowtype;
begin
  if v_admin is null then
    return public.lib_error('login_required', '请先登录馆员账号。');
  end if;
  if not exists (
    select 1 from public.lib_accounts where id = v_admin and role = 'admin' and disabled = false
  ) then
    return public.lib_error('forbidden', '需要馆员权限。');
  end if;
  select * into v_book from public.lib_books where id = p_id for update;
  if not found then
    return public.lib_error('book_not_found', '图书不存在。');
  end if;
  update public.lib_books set active = not active where id = p_id;
  return jsonb_build_object(
    'ok', true,
    'message', case when v_book.active then format('《%s》已下架。', v_book.title) else format('《%s》已重新上架。', v_book.title) end,
    'state', public.lib_state(v_admin)
  );
end;
$$;

create or replace function public.api_admin_delete_book(p_token text, p_id uuid)
returns jsonb language plpgsql volatile security definer
set search_path = public, extensions
as $$
declare
  v_admin uuid := public.lib_session_account(p_token);
  v_book public.lib_books%rowtype;
begin
  if v_admin is null then
    return public.lib_error('login_required', '请先登录馆员账号。');
  end if;
  if not exists (
    select 1 from public.lib_accounts where id = v_admin and role = 'admin' and disabled = false
  ) then
    return public.lib_error('forbidden', '需要馆员权限。');
  end if;
  select * into v_book from public.lib_books where id = p_id for update;
  if not found then
    return public.lib_error('book_not_found', '图书不存在。');
  end if;
  if v_book.borrowed_count > 0 then
    return public.lib_error('book_in_use', '这本书还有未归还的借阅，暂不能删除。');
  end if;
  delete from public.lib_books where id = p_id;
  return jsonb_build_object(
    'ok', true,
    'message', format('《%s》已从馆藏移除。', v_book.title),
    'state', public.lib_state(v_admin)
  );
end;
$$;

create or replace function public.api_admin_add_reader(
  p_token text,
  p_name text,
  p_student_id text,
  p_phone text,
  p_password text
)
returns jsonb language plpgsql volatile security definer
set search_path = public, extensions
as $$
declare
  v_admin uuid := public.lib_session_account(p_token);
  v_name text := btrim(coalesce(p_name, ''));
  v_student text := lower(btrim(coalesce(p_student_id, '')));
  v_phone text := btrim(coalesce(p_phone, ''));
  v_reader_id uuid;
  v_account_id uuid;
begin
  if v_admin is null then
    return public.lib_error('login_required', '请先登录馆员账号。');
  end if;
  if not exists (
    select 1 from public.lib_accounts where id = v_admin and role = 'admin' and disabled = false
  ) then
    return public.lib_error('forbidden', '需要馆员权限。');
  end if;
  if v_name = '' or char_length(v_name) > 40 then
    return public.lib_error('invalid_input', '请填写读者姓名。');
  end if;
  if v_student !~ '^[a-z0-9]{4,20}$' then
    return public.lib_error('invalid_input', '学号需为 4-20 位字母或数字。');
  end if;
  if v_phone !~ '^[0-9]{6,20}$' then
    return public.lib_error('invalid_input', '请填写有效的联系电话。');
  end if;
  if p_password is null or char_length(p_password) < 8 or octet_length(p_password) > 72 then
    return public.lib_error('invalid_password', '初始密码需为 8-72 个字节。');
  end if;
  if exists (select 1 from public.lib_readers where student_id = v_student) then
    return public.lib_error('reader_exists', '该学号已有读者档案，请在读者卡片上开通账号。');
  end if;
  if exists (select 1 from public.lib_accounts where username = v_student) then
    return public.lib_error('username_exists', '该学号已被账号占用。');
  end if;

  begin
    insert into public.lib_readers (name, student_id, phone)
    values (v_name, v_student, v_phone)
    returning id into v_reader_id;

    insert into public.lib_accounts (username, password_hash, role, reader_id)
    values (v_student, public.lib_hash_password(p_password), 'reader', v_reader_id)
    returning id into v_account_id;
  exception when unique_violation then
    return public.lib_error('reader_exists', '该学号已被使用。');
  end;

  return jsonb_build_object(
    'ok', true,
    'message', format('已新增读者 %s，登录名为 %s。', v_name, v_student),
    'state', public.lib_state(v_admin)
  );
end;
$$;

create or replace function public.api_admin_set_password(
  p_token text,
  p_reader_id uuid,
  p_password text
)
returns jsonb language plpgsql volatile security definer
set search_path = public, extensions
as $$
declare
  v_admin uuid := public.lib_session_account(p_token);
  v_reader public.lib_readers%rowtype;
  v_account public.lib_accounts%rowtype;
  v_created boolean := false;
begin
  if v_admin is null then
    return public.lib_error('login_required', '请先登录馆员账号。');
  end if;
  if not exists (
    select 1 from public.lib_accounts where id = v_admin and role = 'admin' and disabled = false
  ) then
    return public.lib_error('forbidden', '需要馆员权限。');
  end if;
  if p_password is null or char_length(p_password) < 8 or octet_length(p_password) > 72 then
    return public.lib_error('invalid_password', '密码需为 8-72 个字节。');
  end if;
  select * into v_reader from public.lib_readers where id = p_reader_id for update;
  if not found then
    return public.lib_error('reader_not_found', '读者不存在。');
  end if;

  select * into v_account from public.lib_accounts where reader_id = p_reader_id;
  if found then
    update public.lib_accounts
    set password_hash = public.lib_hash_password(p_password), disabled = false
    where id = v_account.id;
    update public.lib_sessions
    set revoked_at = now()
    where account_id = v_account.id and revoked_at is null;
  else
    if exists (select 1 from public.lib_accounts where username = v_reader.student_id) then
      return public.lib_error('username_exists', '该学号已被其他账号占用。');
    end if;
    begin
      insert into public.lib_accounts (username, password_hash, role, reader_id)
      values (v_reader.student_id, public.lib_hash_password(p_password), 'reader', v_reader.id)
      returning * into v_account;
      v_created := true;
    exception when unique_violation then
      return public.lib_error('username_exists', '该学号已被其他账号占用。');
    end;
  end if;

  return jsonb_build_object(
    'ok', true,
    'message', case when v_created
      then format('已为 %s 开通账号，登录名为 %s。', v_reader.name, v_reader.student_id)
      else format('已重置 %s 的登录密码。', v_reader.name)
    end,
    'state', public.lib_state(v_admin)
  );
end;
$$;

create or replace function public.api_admin_delete_reader(p_token text, p_reader_id uuid)
returns jsonb language plpgsql volatile security definer
set search_path = public, extensions
as $$
declare
  v_admin uuid := public.lib_session_account(p_token);
  v_reader public.lib_readers%rowtype;
  v_active integer;
begin
  if v_admin is null then
    return public.lib_error('login_required', '请先登录馆员账号。');
  end if;
  if not exists (
    select 1 from public.lib_accounts where id = v_admin and role = 'admin' and disabled = false
  ) then
    return public.lib_error('forbidden', '需要馆员权限。');
  end if;
  select * into v_reader from public.lib_readers where id = p_reader_id for update;
  if not found then
    return public.lib_error('reader_not_found', '读者不存在。');
  end if;
  select count(*)::integer into v_active
  from public.lib_loans where reader_id = p_reader_id and status = 'borrowed';
  if v_active > 0 then
    return public.lib_error('reader_in_use', '该读者还有未归还的图书，暂不能删除。');
  end if;
  delete from public.lib_readers where id = p_reader_id;
  return jsonb_build_object(
    'ok', true,
    'message', format('%s 已从读者名单中移除。', v_reader.name),
    'state', public.lib_state(v_admin)
  );
end;
$$;

create or replace function public.api_admin_borrow(p_token text, p_reader_id uuid, p_book_id uuid)
returns jsonb language plpgsql volatile security definer
set search_path = public, extensions
as $$
declare
  v_admin uuid := public.lib_session_account(p_token);
  v_result jsonb;
begin
  if v_admin is null then
    return public.lib_error('login_required', '请先登录馆员账号。');
  end if;
  if not exists (
    select 1 from public.lib_accounts where id = v_admin and role = 'admin' and disabled = false
  ) then
    return public.lib_error('forbidden', '需要馆员权限。');
  end if;
  v_result := public.lib_borrow_record(p_reader_id, p_book_id);
  if not coalesce((v_result->>'ok')::boolean, false) then
    return v_result;
  end if;
  return jsonb_build_object(
    'ok', true,
    'message', v_result->>'message',
    'state', public.lib_state(v_admin)
  );
end;
$$;

-- ---------------------------------------------------------------------------
-- 7. 权限：内部函数不外露，API 只授权 anon
-- ---------------------------------------------------------------------------
revoke all on function public.lib_today() from public;
revoke all on function public.lib_error(text, text) from public;
revoke all on function public.lib_hash_password(text) from public;
revoke all on function public.lib_verify_password(text, text) from public;
revoke all on function public.lib_token_hash(text) from public;
revoke all on function public.lib_new_token() from public;
revoke all on function public.lib_new_session(uuid) from public;
revoke all on function public.lib_session_account(text) from public;
revoke all on function public.lib_take_attempt(text, integer, interval) from public;
revoke all on function public.lib_state(uuid) from public;
revoke all on function public.lib_borrow_record(uuid, uuid) from public;
revoke all on function public.lib_return_record(uuid) from public;

revoke all on function public.api_bootstrap(text) from public;
revoke all on function public.api_login(text, text) from public;
revoke all on function public.api_register(text, text, text, text) from public;
revoke all on function public.api_logout(text) from public;
revoke all on function public.api_change_password(text, text, text) from public;
revoke all on function public.api_update_profile(text, text, text) from public;
revoke all on function public.api_borrow(text, uuid) from public;
revoke all on function public.api_return(text, uuid) from public;
revoke all on function public.api_admin_add_book(text, text, text, text, text, text, integer, text, text) from public;
revoke all on function public.api_admin_update_book(text, uuid, text, text, text, text, text, integer, text, text) from public;
revoke all on function public.api_admin_toggle_book(text, uuid) from public;
revoke all on function public.api_admin_delete_book(text, uuid) from public;
revoke all on function public.api_admin_add_reader(text, text, text, text, text) from public;
revoke all on function public.api_admin_set_password(text, uuid, text) from public;
revoke all on function public.api_admin_delete_reader(text, uuid) from public;
revoke all on function public.api_admin_borrow(text, uuid, uuid) from public;

grant execute on function public.api_bootstrap(text) to anon;
grant execute on function public.api_login(text, text) to anon;
grant execute on function public.api_register(text, text, text, text) to anon;
grant execute on function public.api_logout(text) to anon;
grant execute on function public.api_change_password(text, text, text) to anon;
grant execute on function public.api_update_profile(text, text, text) to anon;
grant execute on function public.api_borrow(text, uuid) to anon;
grant execute on function public.api_return(text, uuid) to anon;
grant execute on function public.api_admin_add_book(text, text, text, text, text, text, integer, text, text) to anon;
grant execute on function public.api_admin_update_book(text, uuid, text, text, text, text, text, integer, text, text) to anon;
grant execute on function public.api_admin_toggle_book(text, uuid) to anon;
grant execute on function public.api_admin_delete_book(text, uuid) to anon;
grant execute on function public.api_admin_add_reader(text, text, text, text, text) to anon;
grant execute on function public.api_admin_set_password(text, uuid, text) to anon;
grant execute on function public.api_admin_delete_reader(text, uuid) to anon;
grant execute on function public.api_admin_borrow(text, uuid, uuid) to anon;

-- ---------------------------------------------------------------------------
-- 8. 种子数据
-- ---------------------------------------------------------------------------
insert into public.lib_readers (name, student_id, phone) values
  ('林小满', '20230101', '13812345678'),
  ('陈知遥', '20230102', '13923456789'),
  ('周予安', '20220305', '13734567890'),
  ('苏晚晴', '20210507', '13645678901'),
  ('顾南舟', '20230811', '13556789012'),
  ('沈书禾', '20240219', '13467890123')
on conflict (student_id) do nothing;

insert into public.lib_books (
  title, author, isbn, category, publisher, total_copies, cover_color, summary, active
) values
  ('百年孤独', '加西亚·马尔克斯', '9787544253994', '文学', '南海出版公司', 4, '#A2482F', '布恩迪亚家族七代人的魔幻史诗，一部关于孤独与宿命的经典。', true),
  ('活着', '余华', '9787506365437', '文学', '作家出版社', 5, '#7E5339', '福贵的一生穿过苦难与时代，余华笔下最朴素也最沉重的生命叙事。', true),
  ('围城', '钱锺书', '9787020090006', '文学', '人民文学出版社', 3, '#6E6248', '婚姻是一座围城，城外的人想进去，城里的人想出来。', true),
  ('我与地坛', '史铁生', '9787020141043', '文学', '人民文学出版社', 3, '#55603F', '史铁生在地坛的十五年，写给母亲，也写给命运。', true),
  ('小王子', '安托万·德·圣埃克苏佩里', '9787020042494', '文学', '人民文学出版社', 4, '#A97B3F', '每个大人都曾是孩子，虽然只有少数人记得。', true),
  ('深入理解计算机系统', 'Randal E. Bryant', '9787111544937', '计算机', '机械工业出版社', 1, '#3A3A38', '从程序员视角理解计算机系统，CSAPP 经典教材。', true),
  ('代码整洁之道', 'Robert C. Martin', '9787115216878', '计算机', '人民邮电出版社', 3, '#4B5D5C', '让代码像散文一样可读，软件工程者的必修课。', true),
  ('JavaScript 高级程序设计', 'Matt Frisbie', '9787115545381', '计算机', '人民邮电出版社', 3, '#713E36', '前端开发者的案头书，系统掌握 JavaScript 语言与浏览器。', true),
  ('算法导论', 'Thomas H. Cormen', '9787111407010', '计算机', '机械工业出版社', 2, '#3E4B3F', '算法领域的百科全书，从排序到图论的完整知识体系。', true),
  ('凤凰架构', '周志明', '9787111683230', '计算机', '机械工业出版社', 2, '#6B4553', '从单体到云原生，构建可靠大型分布式系统的实践指南。', true),
  ('万历十五年', '黄仁宇', '9787108009821', '历史', '生活·读书·新知三联书店', 4, '#A2482F', '以 1587 年为切口，观察明代政治与制度的深层困局。', true),
  ('人类简史', '尤瓦尔·赫拉利', '9787508647357', '历史', '中信出版社', 5, '#3E4B3F', '从认知革命到人工智能，重新讲述智人的全球史。', true),
  ('中国历代政治得失', '钱穆', '9787108015334', '历史', '生活·读书·新知三联书店', 3, '#6E6248', '钱穆以五讲梳理汉唐宋明清的政治制度与得失。', true),
  ('枪炮、病菌与钢铁', '贾雷德·戴蒙德', '9787508660752', '历史', '中信出版社', 3, '#713E36', '地理与环境如何塑造文明之间的不平等。', true),
  ('叫魂', '孔飞力', '9787108049025', '历史', '生活·读书·新知三联书店', 2, '#3A3A38', '1768 年的一场妖术恐慌，折射盛清社会的权力与人心。', true),
  ('艺术的故事', 'E.H. 贡布里希', '9787549401024', '艺术', '广西美术出版社', 3, '#A97B3F', '贡布里希写给所有人的艺术史入门，从洞穴画到现代主义。', true),
  ('美的历程', '李泽厚', '9787108005601', '艺术', '生活·读书·新知三联书店', 3, '#6B4553', '李泽厚以抒情笔触勾勒中国审美意识的千年流变。', true),
  ('观看之道', '约翰·伯格', '9787549558193', '艺术', '广西师范大学出版社', 2, '#4B5D5C', '图像如何被观看，又被谁的目光塑造。', true),
  ('局部：陌生的经验', '陈丹青', '9787547720265', '艺术', '北京日报出版社', 2, '#7E5339', '陈丹青的私人艺术史，讲述被忽略的局部与经验。', false),
  ('中国美术史', '洪再新', '9787810830034', '艺术', '中国美术学院出版社', 2, '#A2482F', '从新石器彩陶到二十世纪，一部系统的中国美术通史。', true),
  ('时间简史', '史蒂芬·霍金', '9787535732309', '科学', '湖南科学技术出版社', 4, '#3A3A38', '从大爆炸到黑洞，霍金写给普通读者的宇宙简史。', true),
  ('自私的基因', '理查德·道金斯', '9787508691589', '科学', '中信出版社', 3, '#3E4B3F', '以基因的视角重新理解生命、合作与演化。', true),
  ('万物简史', '比尔·布莱森', '9787544860431', '科学', '接力出版社', 3, '#4B5D5C', '一场关于宇宙、地球与生命的科学漫游。', true),
  ('上帝掷骰子吗', '曹天元', '9787559632180', '科学', '北京联合出版公司', 3, '#6B4553', '量子物理史话，在科学与哲学的交界处追问实在。', true),
  ('宇宙', '卡尔·萨根', '9787555107328', '科学', '广西科学技术出版社', 2, '#6E6248', '卡尔·萨根的宇宙史诗，把科学与诗意写在同一页。', true),
  ('沉思录', '马可·奥勒留', '9787511706430', '哲学', '中央编译出版社', 3, '#A97B3F', '一位罗马皇帝写给自己的箴言，斯多葛哲学的日常实践。', true),
  ('苏菲的世界', '乔斯坦·贾德', '9787506380263', '哲学', '作家出版社', 4, '#713E36', '一封神秘来信，带少女苏菲走进三千年哲学史。', true),
  ('理想国', '柏拉图', '9787100017565', '哲学', '商务印书馆', 2, '#55603F', '关于正义、城邦与灵魂的对话，西方哲学的源头之一。', true),
  ('存在与时间', '马丁·海德格尔', '9787100116503', '哲学', '商务印书馆', 2, '#3A3A38', '海德格尔对存在意义的追问，二十世纪哲学的转折点。', true),
  ('中国哲学简史', '冯友兰', '9787301238929', '哲学', '北京大学出版社', 3, '#7E5339', '冯友兰以简驭繁，为普通读者梳理中国哲学的脉络。', true)
on conflict (isbn) do nothing;

-- 管理员账号（读者账号由读者注册或馆员开通）
insert into public.lib_accounts (username, password_hash, role, reader_id)
values ('admin', public.lib_hash_password('CHANGE_ME_ADMIN_PASSWORD'), 'admin', null)
on conflict (username) do nothing;

-- 20 条借阅记录（12 借阅中含 3 条逾期 + 8 已归还），日期相对今天滚动
with seed_data (seed_key, reader_student, book_isbn, borrow_offset, return_offset) as (
  values
    ('L001', '20230101', '9787544253994', -42, null),
    ('L002', '20230102', '9787111544937', -38, null),
    ('L003', '20220305', '9787108009821', -45, null),
    ('L004', '20230101', '9787115545381', -6, null),
    ('L005', '20230101', '9787535732309', -12, null),
    ('L006', '20230102', '9787506365437', -3, null),
    ('L007', '20220305', '9787508647357', -20, null),
    ('L008', '20210507', '9787549401024', -9, null),
    ('L009', '20210507', '9787506380263', -15, null),
    ('L010', '20230811', '9787115216878', -2, null),
    ('L011', '20230811', '9787511706430', -25, null),
    ('L012', '20240219', '9787508691589', -5, null),
    ('L013', '20230101', '9787544253994', -95, -70),
    ('L014', '20230102', '9787506365437', -120, -95),
    ('L015', '20220305', '9787544253994', -110, -88),
    ('L016', '20210507', '9787555107328', -100, -75),
    ('L017', '20230102', '9787506365437', -88, -60),
    ('L018', '20220305', '9787508647357', -70, -45),
    ('L019', '20210507', '9787535732309', -80, -52),
    ('L020', '20230811', '9787549401024', -60, -35)
)
insert into public.lib_loans (
  seed_key, reader_id, book_id, borrow_date, due_date, return_date, status
)
select
  s.seed_key,
  r.id,
  b.id,
  public.lib_today() + s.borrow_offset,
  public.lib_today() + s.borrow_offset + 30,
  case when s.return_offset is null then null else public.lib_today() + s.return_offset end,
  case when s.return_offset is null then 'borrowed' else 'returned' end
from seed_data s
join public.lib_readers r on r.student_id = s.reader_student
join public.lib_books b on b.isbn = s.book_isbn
on conflict (seed_key) do nothing;

-- 让库存计数与借阅记录保持一致
update public.lib_books b
set borrowed_count = coalesce(
  (select count(*)::integer from public.lib_loans l where l.book_id = b.id and l.status = 'borrowed'),
  0
);

notify pgrst, 'reload schema';
