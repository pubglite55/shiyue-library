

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
      'name', coalesce(v_name, U&'\9986\5458'),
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
    return public.lib_error('reader_not_found', U&'\8BFB\8005\4E0D\5B58\5728\3002');
  end if;

  select count(*)::integer into v_active
  from public.lib_loans
  where reader_id = p_reader_id and status = 'borrowed';
  if v_active >= 5 then
    return public.lib_error('loan_limit', U&'\6BCF\4F4D\8BFB\8005\6700\591A\540C\65F6\501F\9605 5 \672C\FF0C\8BF7\5148\5F52\8FD8\4E00\672C\3002');
  end if;

  select * into v_book from public.lib_books where id = p_book_id for update;
  if not found then
    return public.lib_error('book_not_found', U&'\56FE\4E66\4E0D\5B58\5728\3002');
  end if;
  if not v_book.active then
    return public.lib_error('book_inactive', U&'\8FD9\672C\4E66\5DF2\4E0B\67B6\FF0C\6682\4E0D\53EF\501F\3002');
  end if;
  if exists (
    select 1 from public.lib_loans
    where reader_id = p_reader_id and book_id = p_book_id and status = 'borrowed'
  ) then
    return public.lib_error('duplicate_loan', U&'\8BE5\8BFB\8005\6B63\5728\501F\9605\8FD9\672C\4E66\3002');
  end if;
  if v_book.borrowed_count >= v_book.total_copies then
    return public.lib_error('no_copies', U&'\8FD9\672C\4E66\6682\65F6\6CA1\6709\53EF\501F\9986\85CF\3002');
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
      U&'\501F\9605\6210\529F\FF0C\5E94\4E8E %s \524D\5F52\8FD8\3002',
      to_char(v_due, U&'YYYY"\5E74"FMMM"\6708"FMDD"\65E5"')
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
    return public.lib_error('loan_not_found', U&'\501F\9605\8BB0\5F55\4E0D\5B58\5728\3002');
  end if;
  if v_loan.status = 'returned' then
    return public.lib_error('already_returned', U&'\8FD9\672C\4E66\5DF2\7ECF\5F52\8FD8\8FC7\4E86\3002');
  end if;

  update public.lib_loans
  set status = 'returned', return_date = public.lib_today()
  where id = p_loan_id;

  update public.lib_books
  set borrowed_count = greatest(0, borrowed_count - 1)
  where id = v_loan.book_id;

  return jsonb_build_object('ok', true, 'message', U&'\56FE\4E66\5DF2\5F52\8FD8\FF0C\9986\85CF\6570\91CF\5DF2\6062\590D\3002');
end;
$$;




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
    return public.lib_error('invalid_credentials', U&'\5B66\53F7\6216\5BC6\7801\9519\8BEF\3002');
  end if;
  v_limit := public.lib_take_attempt('login:' || v_username, 10, interval '15 minutes');
  if not coalesce((v_limit->>'allowed')::boolean, false) then
    return public.lib_error('rate_limited', U&'\5C1D\8BD5\8FC7\4E8E\9891\7E41\FF0C\8BF7\7A0D\540E\518D\8BD5\3002');
  end if;
  if p_password is null or char_length(p_password) < 1 or octet_length(p_password) > 72 then
    return public.lib_error('invalid_credentials', U&'\5B66\53F7\6216\5BC6\7801\9519\8BEF\3002');
  end if;

  select * into v_row from public.lib_accounts where username = v_username limit 1;
  if not found then
    perform public.lib_hash_password(p_password);
    return public.lib_error('invalid_credentials', U&'\5B66\53F7\6216\5BC6\7801\9519\8BEF\3002');
  end if;
  if v_row.disabled then
    return public.lib_error('account_disabled', U&'\8BE5\8D26\53F7\5DF2\505C\7528\FF0C\8BF7\8054\7CFB\9986\5458\3002');
  end if;
  if not public.lib_verify_password(p_password, v_row.password_hash) then
    return public.lib_error('invalid_credentials', U&'\5B66\53F7\6216\5BC6\7801\9519\8BEF\3002');
  end if;

  v_token := public.lib_new_session(v_row.id);
  return jsonb_build_object(
    'ok', true,
    'token', v_token,
    'message', U&'\767B\5F55\6210\529F\3002',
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
    return public.lib_error('invalid_input', U&'\5B66\53F7\9700\4E3A 4-20 \4F4D\5B57\6BCD\6216\6570\5B57\3002');
  end if;
  if v_name = '' or char_length(v_name) > 40 then
    return public.lib_error('invalid_input', U&'\8BF7\586B\5199\59D3\540D\FF08\4E0D\8D85\8FC7 40 \5B57\FF09\3002');
  end if;
  if v_phone !~ '^[0-9]{6,20}$' then
    return public.lib_error('invalid_input', U&'\8BF7\586B\5199\6709\6548\7684\8054\7CFB\7535\8BDD\3002');
  end if;
  if p_password is null or char_length(p_password) < 8 or octet_length(p_password) > 72 then
    return public.lib_error('invalid_password', U&'\5BC6\7801\9700\4E3A 8-72 \4E2A\5B57\8282\3002');
  end if;

  v_limit := public.lib_take_attempt('register:' || v_student, 5, interval '1 hour');
  if not coalesce((v_limit->>'allowed')::boolean, false) then
    return public.lib_error('rate_limited', U&'\6CE8\518C\5C1D\8BD5\8FC7\4E8E\9891\7E41\FF0C\8BF7\7A0D\540E\518D\8BD5\3002');
  end if;

  if exists (select 1 from public.lib_readers where student_id = v_student) then
    return public.lib_error('reader_exists', U&'\8BE5\5B66\53F7\5DF2\6709\8BFB\8005\6863\6848\FF0C\8BF7\8054\7CFB\9986\5458\5F00\901A\8D26\53F7\3002');
  end if;
  if exists (select 1 from public.lib_accounts where username = v_student) then
    return public.lib_error('reader_exists', U&'\8BE5\5B66\53F7\5DF2\88AB\6CE8\518C\FF0C\8BF7\76F4\63A5\767B\5F55\3002');
  end if;

  begin
    insert into public.lib_readers (name, student_id, phone)
    values (v_name, v_student, v_phone)
    returning id into v_reader_id;

    insert into public.lib_accounts (username, password_hash, role, reader_id)
    values (v_student, public.lib_hash_password(p_password), 'reader', v_reader_id)
    returning id into v_account_id;
  exception when unique_violation then
    return public.lib_error('reader_exists', U&'\8BE5\5B66\53F7\5DF2\88AB\6CE8\518C\FF0C\8BF7\76F4\63A5\767B\5F55\3002');
  end;

  v_token := public.lib_new_session(v_account_id);
  return jsonb_build_object(
    'ok', true,
    'token', v_token,
    'message', U&'\6CE8\518C\6210\529F\FF0C\6B22\8FCE\6765\5230\62FE\9875\56FE\4E66\9986\3002',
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
  return jsonb_build_object('ok', true, 'message', U&'\5DF2\9000\51FA\767B\5F55\3002');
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
    return public.lib_error('login_required', U&'\8BF7\5148\767B\5F55\3002');
  end if;
  if p_current_password is null or p_new_password is null
     or char_length(p_new_password) < 8 or octet_length(p_new_password) > 72 then
    return public.lib_error('invalid_password', U&'\65B0\5BC6\7801\9700\4E3A 8-72 \4E2A\5B57\8282\3002');
  end if;
  select * into v_row from public.lib_accounts where id = v_account_id;
  if not found or not public.lib_verify_password(p_current_password, v_row.password_hash) then
    return public.lib_error('invalid_credentials', U&'\5F53\524D\5BC6\7801\4E0D\6B63\786E\3002');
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
    'message', U&'\5BC6\7801\5DF2\66F4\65B0\3002',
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
    return public.lib_error('login_required', U&'\8BF7\5148\767B\5F55\3002');
  end if;
  select role, reader_id into v_role, v_reader_id
  from public.lib_accounts where id = v_account_id;
  if v_role is distinct from 'reader' or v_reader_id is null then
    return public.lib_error('forbidden', U&'\8BE5\64CD\4F5C\9700\8981\8BFB\8005\8D26\53F7\3002');
  end if;
  if v_name = '' or char_length(v_name) > 40 then
    return public.lib_error('invalid_input', U&'\8BF7\586B\5199\59D3\540D\FF08\4E0D\8D85\8FC7 40 \5B57\FF09\3002');
  end if;
  if v_phone !~ '^[0-9]{6,20}$' then
    return public.lib_error('invalid_input', U&'\8BF7\586B\5199\6709\6548\7684\8054\7CFB\7535\8BDD\3002');
  end if;

  update public.lib_readers set name = v_name, phone = v_phone where id = v_reader_id;
  return jsonb_build_object(
    'ok', true,
    'message', U&'\8D44\6599\5DF2\66F4\65B0\3002',
    'state', public.lib_state(v_account_id)
  );
end;
$$;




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
    return public.lib_error('login_required', U&'\8BF7\5148\767B\5F55\8BFB\8005\8D26\53F7\3002');
  end if;
  select role, reader_id into v_role, v_reader_id
  from public.lib_accounts where id = v_account_id;
  if v_role is distinct from 'reader' or v_reader_id is null then
    return public.lib_error('forbidden', U&'\8BF7\4F7F\7528\8BFB\8005\8D26\53F7\501F\9605\56FE\4E66\3002');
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
    return public.lib_error('login_required', U&'\8BF7\5148\767B\5F55\3002');
  end if;
  select role, reader_id into v_role, v_reader_id
  from public.lib_accounts where id = v_account_id;

  select reader_id into v_loan_reader from public.lib_loans where id = p_loan_id;
  if not found then
    return public.lib_error('loan_not_found', U&'\501F\9605\8BB0\5F55\4E0D\5B58\5728\3002');
  end if;
  if v_role = 'reader' and v_loan_reader <> v_reader_id then
    return public.lib_error('forbidden', U&'\4E0D\80FD\5F52\8FD8\5176\4ED6\8BFB\8005\7684\501F\9605\3002');
  end if;
  if v_role not in ('reader', 'admin') then
    return public.lib_error('forbidden', U&'\6CA1\6709\5F52\8FD8\6743\9650\3002');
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
    return public.lib_error('login_required', U&'\8BF7\5148\767B\5F55\9986\5458\8D26\53F7\3002');
  end if;
  if not exists (
    select 1 from public.lib_accounts where id = v_admin and role = 'admin' and disabled = false
  ) then
    return public.lib_error('forbidden', U&'\9700\8981\9986\5458\6743\9650\3002');
  end if;
  if v_title = '' or char_length(v_title) > 100 or v_author = '' or char_length(v_author) > 100 then
    return public.lib_error('invalid_input', U&'\8BF7\586B\5199\4E66\540D\4E0E\4F5C\8005\3002');
  end if;
  if v_isbn !~ '^[0-9]{10,13}$' then
    return public.lib_error('invalid_input', U&'ISBN \9700\4E3A 10-13 \4F4D\6570\5B57\3002');
  end if;
  if v_category not in (U&'\6587\5B66', U&'\8BA1\7B97\673A', U&'\5386\53F2', U&'\827A\672F', U&'\79D1\5B66', U&'\54F2\5B66') then
    return public.lib_error('invalid_input', U&'\8BF7\9009\62E9\6709\6548\5206\7C7B\3002');
  end if;
  if v_publisher = '' or char_length(v_publisher) > 100 or char_length(v_summary) > 1000 then
    return public.lib_error('invalid_input', U&'\8BF7\68C0\67E5\51FA\7248\793E\6216\7B80\4ECB\957F\5EA6\3002');
  end if;
  if p_total is null or p_total < 1 or p_total > 999 then
    return public.lib_error('invalid_input', U&'\9986\85CF\603B\6570\9700\5728 1-999 \4E4B\95F4\3002');
  end if;
  if v_cover = '' or char_length(v_cover) > 20 then
    return public.lib_error('invalid_input', U&'\8BF7\9009\62E9\5C01\9762\8272\5757\3002');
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
    return public.lib_error('isbn_exists', U&'\8BE5 ISBN \5DF2\5B58\5728\3002');
  end if;
  return jsonb_build_object(
    'ok', true,
    'message', format(U&'\300A%s\300B\5DF2\52A0\5165\9986\85CF\3002', v_title),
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
    return public.lib_error('login_required', U&'\8BF7\5148\767B\5F55\9986\5458\8D26\53F7\3002');
  end if;
  if not exists (
    select 1 from public.lib_accounts where id = v_admin and role = 'admin' and disabled = false
  ) then
    return public.lib_error('forbidden', U&'\9700\8981\9986\5458\6743\9650\3002');
  end if;
  select * into v_book from public.lib_books where id = p_id for update;
  if not found then
    return public.lib_error('book_not_found', U&'\56FE\4E66\4E0D\5B58\5728\3002');
  end if;
  if v_title = '' or char_length(v_title) > 100 or v_author = '' or char_length(v_author) > 100 then
    return public.lib_error('invalid_input', U&'\8BF7\586B\5199\4E66\540D\4E0E\4F5C\8005\3002');
  end if;
  if v_isbn !~ '^[0-9]{10,13}$' then
    return public.lib_error('invalid_input', U&'ISBN \9700\4E3A 10-13 \4F4D\6570\5B57\3002');
  end if;
  if v_category not in (U&'\6587\5B66', U&'\8BA1\7B97\673A', U&'\5386\53F2', U&'\827A\672F', U&'\79D1\5B66', U&'\54F2\5B66') then
    return public.lib_error('invalid_input', U&'\8BF7\9009\62E9\6709\6548\5206\7C7B\3002');
  end if;
  if v_publisher = '' or char_length(v_publisher) > 100 or char_length(v_summary) > 1000 then
    return public.lib_error('invalid_input', U&'\8BF7\68C0\67E5\51FA\7248\793E\6216\7B80\4ECB\957F\5EA6\3002');
  end if;
  if p_total is null or p_total < v_book.borrowed_count or p_total > 999 then
    return public.lib_error('stock_too_low', format(U&'\9986\85CF\603B\6570\4E0D\80FD\5C11\4E8E\5F53\524D\5728\501F\7684 %s \672C\3002', v_book.borrowed_count));
  end if;
  if exists (select 1 from public.lib_books where isbn = v_isbn and id <> p_id) then
    return public.lib_error('isbn_exists', U&'\8BE5 ISBN \5DF2\88AB\5176\4ED6\56FE\4E66\4F7F\7528\3002');
  end if;
  if v_cover = '' or char_length(v_cover) > 20 then
    return public.lib_error('invalid_input', U&'\8BF7\9009\62E9\5C01\9762\8272\5757\3002');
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
    'message', format(U&'\300A%s\300B\4FE1\606F\5DF2\66F4\65B0\3002', v_title),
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
    return public.lib_error('login_required', U&'\8BF7\5148\767B\5F55\9986\5458\8D26\53F7\3002');
  end if;
  if not exists (
    select 1 from public.lib_accounts where id = v_admin and role = 'admin' and disabled = false
  ) then
    return public.lib_error('forbidden', U&'\9700\8981\9986\5458\6743\9650\3002');
  end if;
  select * into v_book from public.lib_books where id = p_id for update;
  if not found then
    return public.lib_error('book_not_found', U&'\56FE\4E66\4E0D\5B58\5728\3002');
  end if;
  update public.lib_books set active = not active where id = p_id;
  return jsonb_build_object(
    'ok', true,
    'message', case when v_book.active then format(U&'\300A%s\300B\5DF2\4E0B\67B6\3002', v_book.title) else format(U&'\300A%s\300B\5DF2\91CD\65B0\4E0A\67B6\3002', v_book.title) end,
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
    return public.lib_error('login_required', U&'\8BF7\5148\767B\5F55\9986\5458\8D26\53F7\3002');
  end if;
  if not exists (
    select 1 from public.lib_accounts where id = v_admin and role = 'admin' and disabled = false
  ) then
    return public.lib_error('forbidden', U&'\9700\8981\9986\5458\6743\9650\3002');
  end if;
  select * into v_book from public.lib_books where id = p_id for update;
  if not found then
    return public.lib_error('book_not_found', U&'\56FE\4E66\4E0D\5B58\5728\3002');
  end if;
  if v_book.borrowed_count > 0 then
    return public.lib_error('book_in_use', U&'\8FD9\672C\4E66\8FD8\6709\672A\5F52\8FD8\7684\501F\9605\FF0C\6682\4E0D\80FD\5220\9664\3002');
  end if;
  delete from public.lib_books where id = p_id;
  return jsonb_build_object(
    'ok', true,
    'message', format(U&'\300A%s\300B\5DF2\4ECE\9986\85CF\79FB\9664\3002', v_book.title),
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
    return public.lib_error('login_required', U&'\8BF7\5148\767B\5F55\9986\5458\8D26\53F7\3002');
  end if;
  if not exists (
    select 1 from public.lib_accounts where id = v_admin and role = 'admin' and disabled = false
  ) then
    return public.lib_error('forbidden', U&'\9700\8981\9986\5458\6743\9650\3002');
  end if;
  if v_name = '' or char_length(v_name) > 40 then
    return public.lib_error('invalid_input', U&'\8BF7\586B\5199\8BFB\8005\59D3\540D\3002');
  end if;
  if v_student !~ '^[a-z0-9]{4,20}$' then
    return public.lib_error('invalid_input', U&'\5B66\53F7\9700\4E3A 4-20 \4F4D\5B57\6BCD\6216\6570\5B57\3002');
  end if;
  if v_phone !~ '^[0-9]{6,20}$' then
    return public.lib_error('invalid_input', U&'\8BF7\586B\5199\6709\6548\7684\8054\7CFB\7535\8BDD\3002');
  end if;
  if p_password is null or char_length(p_password) < 8 or octet_length(p_password) > 72 then
    return public.lib_error('invalid_password', U&'\521D\59CB\5BC6\7801\9700\4E3A 8-72 \4E2A\5B57\8282\3002');
  end if;
  if exists (select 1 from public.lib_readers where student_id = v_student) then
    return public.lib_error('reader_exists', U&'\8BE5\5B66\53F7\5DF2\6709\8BFB\8005\6863\6848\FF0C\8BF7\5728\8BFB\8005\5361\7247\4E0A\5F00\901A\8D26\53F7\3002');
  end if;
  if exists (select 1 from public.lib_accounts where username = v_student) then
    return public.lib_error('username_exists', U&'\8BE5\5B66\53F7\5DF2\88AB\8D26\53F7\5360\7528\3002');
  end if;

  begin
    insert into public.lib_readers (name, student_id, phone)
    values (v_name, v_student, v_phone)
    returning id into v_reader_id;

    insert into public.lib_accounts (username, password_hash, role, reader_id)
    values (v_student, public.lib_hash_password(p_password), 'reader', v_reader_id)
    returning id into v_account_id;
  exception when unique_violation then
    return public.lib_error('reader_exists', U&'\8BE5\5B66\53F7\5DF2\88AB\4F7F\7528\3002');
  end;

  return jsonb_build_object(
    'ok', true,
    'message', format(U&'\5DF2\65B0\589E\8BFB\8005 %s\FF0C\767B\5F55\540D\4E3A %s\3002', v_name, v_student),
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
    return public.lib_error('login_required', U&'\8BF7\5148\767B\5F55\9986\5458\8D26\53F7\3002');
  end if;
  if not exists (
    select 1 from public.lib_accounts where id = v_admin and role = 'admin' and disabled = false
  ) then
    return public.lib_error('forbidden', U&'\9700\8981\9986\5458\6743\9650\3002');
  end if;
  if p_password is null or char_length(p_password) < 8 or octet_length(p_password) > 72 then
    return public.lib_error('invalid_password', U&'\5BC6\7801\9700\4E3A 8-72 \4E2A\5B57\8282\3002');
  end if;
  select * into v_reader from public.lib_readers where id = p_reader_id for update;
  if not found then
    return public.lib_error('reader_not_found', U&'\8BFB\8005\4E0D\5B58\5728\3002');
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
      return public.lib_error('username_exists', U&'\8BE5\5B66\53F7\5DF2\88AB\5176\4ED6\8D26\53F7\5360\7528\3002');
    end if;
    begin
      insert into public.lib_accounts (username, password_hash, role, reader_id)
      values (v_reader.student_id, public.lib_hash_password(p_password), 'reader', v_reader.id)
      returning * into v_account;
      v_created := true;
    exception when unique_violation then
      return public.lib_error('username_exists', U&'\8BE5\5B66\53F7\5DF2\88AB\5176\4ED6\8D26\53F7\5360\7528\3002');
    end;
  end if;

  return jsonb_build_object(
    'ok', true,
    'message', case when v_created
      then format(U&'\5DF2\4E3A %s \5F00\901A\8D26\53F7\FF0C\767B\5F55\540D\4E3A %s\3002', v_reader.name, v_reader.student_id)
      else format(U&'\5DF2\91CD\7F6E %s \7684\767B\5F55\5BC6\7801\3002', v_reader.name)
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
    return public.lib_error('login_required', U&'\8BF7\5148\767B\5F55\9986\5458\8D26\53F7\3002');
  end if;
  if not exists (
    select 1 from public.lib_accounts where id = v_admin and role = 'admin' and disabled = false
  ) then
    return public.lib_error('forbidden', U&'\9700\8981\9986\5458\6743\9650\3002');
  end if;
  select * into v_reader from public.lib_readers where id = p_reader_id for update;
  if not found then
    return public.lib_error('reader_not_found', U&'\8BFB\8005\4E0D\5B58\5728\3002');
  end if;
  select count(*)::integer into v_active
  from public.lib_loans where reader_id = p_reader_id and status = 'borrowed';
  if v_active > 0 then
    return public.lib_error('reader_in_use', U&'\8BE5\8BFB\8005\8FD8\6709\672A\5F52\8FD8\7684\56FE\4E66\FF0C\6682\4E0D\80FD\5220\9664\3002');
  end if;
  delete from public.lib_readers where id = p_reader_id;
  return jsonb_build_object(
    'ok', true,
    'message', format(U&'%s \5DF2\4ECE\8BFB\8005\540D\5355\4E2D\79FB\9664\3002', v_reader.name),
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
    return public.lib_error('login_required', U&'\8BF7\5148\767B\5F55\9986\5458\8D26\53F7\3002');
  end if;
  if not exists (
    select 1 from public.lib_accounts where id = v_admin and role = 'admin' and disabled = false
  ) then
    return public.lib_error('forbidden', U&'\9700\8981\9986\5458\6743\9650\3002');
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


