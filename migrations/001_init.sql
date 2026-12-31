create table users (
  id uuid primary key default gen_random_uuid(),
  email text not null unique check (email = lower(email)),
  name text not null,
  password_hash text not null,
  settings jsonb not null default '{}',
  evidence_seq int not null default 0,
  created_at timestamptz not null default now()
);
create table sessions (
  token_hash text primary key,
  user_id uuid not null references users(id) on delete cascade,
  created_at timestamptz not null default now(),
  expires_at timestamptz not null
);
create index on sessions(user_id);
create table login_attempts (key text not null, at timestamptz not null default now());
create index on login_attempts(key, at);

-- Every child row points at (user_id, id), so a row can never be linked to another person's data.
create table goals (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references users(id) on delete cascade,
  parent_id uuid,
  level text not null check (level in ('year','quarter','month','week')),
  category text not null check (category in ('academics','business','health','discipline')),
  title text not null,
  done_definition text not null,
  due_date date not null,
  status text not null default 'active' check (status in ('active','achieved','dropped')),
  metric_name text, metric_start double precision, metric_target double precision,
  created_at timestamptz not null default now(),
  closed_at timestamptz,
  unique (user_id, id),
  foreign key (user_id, parent_id) references goals(user_id, id)
);
create table goal_updates (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null, goal_id uuid not null,
  value double precision not null, note text not null default '', date date not null,
  created_at timestamptz not null default now(),
  foreign key (user_id, goal_id) references goals(user_id, id) on delete cascade
);
create table days (
  user_id uuid not null references users(id) on delete cascade,
  date date not null,
  outcomes jsonb not null default '[]',
  commitments text not null default '',
  committed_at timestamptz,
  closed_at timestamptz,
  auto_closed boolean not null default false,
  difficult boolean not null default false,
  sleep_hours double precision check (sleep_hours between 0 and 24),
  review jsonb,
  score jsonb,       -- written once when the day closes
  outcome text check (outcome in ('victory','partial','missed')),
  primary key (user_id, date)
);
create table tasks (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null,
  date date not null,
  goal_id uuid,
  origin_id uuid,
  carried int not null default 0,
  category text not null check (category in ('academics','business','health','discipline')),
  priority int not null check (priority between 0 and 2),
  title text not null,
  done_definition text not null,
  est_minutes int not null check (est_minutes between 5 and 600),
  scheduled_time text,
  is_main boolean not null default false,
  self_report_ok boolean not null default false,
  late boolean not null default false,
  status text not null default 'planned' check (status in ('planned','completed')),
  completed_at timestamptz,
  drop_reason text,
  notes text not null default '',
  obstacles text not null default '',
  created_at timestamptz not null default now(),
  unique (user_id, id),
  foreign key (user_id, date) references days(user_id, date) on delete cascade,
  foreign key (user_id, goal_id) references goals(user_id, id)
);
create index on tasks(user_id, date);
create unique index one_main_per_day on tasks(user_id, date) where is_main;
create table time_entries (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null, task_id uuid not null,
  started_at timestamptz not null default now(),
  ended_at timestamptz,
  manual_minutes int check (manual_minutes between 1 and 600),
  auto_stopped boolean not null default false,
  foreign key (user_id, task_id) references tasks(user_id, id) on delete cascade
);
create index on time_entries(user_id, task_id);
create unique index one_running_timer on time_entries(user_id) where ended_at is null;
create table files (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references users(id) on delete cascade,
  name text not null, mime text not null, size int not null, sha256 text not null, data bytea not null,
  thumb bytea, -- small preview for lists, so browsing the vault does not download full photos
  created_at timestamptz not null default now(),
  unique (user_id, id)
);
create table evidence (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references users(id) on delete cascade,
  code text not null,
  task_id uuid,
  date date not null,
  category text not null check (category in ('academics','business','health','discipline')),
  kind text not null check (kind in ('text','image','document','link','manual')),
  description text not null,
  body text not null default '',
  url text,
  file_id uuid,
  status text not null check (status in ('self_reported','attached','independently_verifiable')),
  status_note text not null default '',
  after_close boolean not null default false,
  submitted_at timestamptz not null default now(),
  unique (user_id, code),
  foreign key (user_id, task_id) references tasks(user_id, id),
  foreign key (user_id, file_id) references files(user_id, id)
);
create index on evidence(user_id, date);
create table distractions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references users(id) on delete cascade,
  date date not null,
  kind text not null check (kind in ('distraction','entertainment')),
  what text not null, minutes int not null check (minutes between 1 and 1440),
  planned_minutes int check (planned_minutes between 1 and 1440),
  avoided_task_id uuid, why text not null default '',
  created_at timestamptz not null default now(),
  foreign key (user_id, avoided_task_id) references tasks(user_id, id)
);
create index on distractions(user_id, date);
create table coach_reports (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references users(id) on delete cascade,
  kind text not null check (kind in ('daily','weekly','monthly','question')),
  period_start date not null, period_end date not null,
  question text, output jsonb not null, model text not null,
  created_at timestamptz not null default now()
);
