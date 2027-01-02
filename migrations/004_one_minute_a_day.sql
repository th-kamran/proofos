-- Tasks that come back by themselves. days has one bit for each weekday, and Sunday is 1.
create table routines (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references users(id) on delete cascade,
  title text not null, done_definition text not null default '',
  category text not null check (category in ('academics','business','health','discipline')),
  priority int not null check (priority between 0 and 2),
  est_minutes int not null check (est_minutes between 5 and 600),
  scheduled_time text, cue text not null default '', goal_id uuid, self_report_ok boolean not null default false,
  days int not null check (days between 1 and 127),
  created_at timestamptz not null default now(), ended_at timestamptz,
  unique (user_id, id),
  foreign key (user_id, goal_id) references goals(user_id, id)
);
-- Finished study work that comes back as a test from memory. step counts how often it has come back.
create table revisits (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references users(id) on delete cascade,
  task_id uuid not null, title text not null, due date not null, step int not null default 0,
  created_at timestamptz not null default now(), ended_at timestamptz,
  unique (user_id, id), unique (user_id, task_id),
  foreign key (user_id, task_id) references tasks(user_id, id)
);
alter table tasks add column routine_id uuid, add column revisit_id uuid;
alter table tasks add foreign key (user_id, routine_id) references routines(user_id, id);
alter table tasks add foreign key (user_id, revisit_id) references revisits(user_id, id);
alter table tasks alter column done_definition set default '';
-- filled_at: when the repeating tasks were put into the draft, so one that was deleted stays deleted.
alter table days add column filled_at timestamptz;
-- A day off that was declared. It neither counts towards a row of days nor ends it.
alter table days add column rest text check (rest in ('rest','sick','exam','holiday'));
-- expected: the date is a guess until the school or the board announces it.
create table exams (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references users(id) on delete cascade,
  title text not null, date date not null, expected boolean not null default false,
  created_at timestamptz not null default now()
);
create index on exams(user_id, date);
