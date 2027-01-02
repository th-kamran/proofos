-- When the person last opened the app. After a week of silence the reminders stop by themselves.
alter table users add column seen_on date;
-- Keys the app makes for itself, such as the pair that signs reminders.
create table app_keys (name text primary key, value jsonb not null, created_at timestamptz not null default now());

-- One row for each device that shows reminders.
create table push_subscriptions (
  endpoint text primary key,
  user_id uuid not null references users(id) on delete cascade,
  p256dh text not null, auth text not null, created_at timestamptz not null default now()
);
create index on push_subscriptions(user_id);
-- sent_on: the day it was sent for, so nobody gets the same one twice. 'task' has no time of its own, it follows the plan.
create table reminders (
  user_id uuid not null references users(id) on delete cascade,
  kind text not null check (kind in ('plan','review','task')),
  time text, sent_on date,
  primary key (user_id, kind)
);
alter table tasks add column reminded_at timestamptz;

-- Things saved on a phone without a connection arrive later, maybe twice. Each one is done once.
create table arrivals (
  user_id uuid not null references users(id) on delete cascade, id uuid not null,
  message text not null default '', at timestamptz not null default now(),
  primary key (user_id, id)
);

-- One trusted person who sees proof through a private link, without an account. Only a fingerprint of the link is kept.
create table partners (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references users(id) on delete cascade,
  name text not null, token_hash text not null unique,
  files boolean not null default false, areas text[] not null,
  created_at timestamptz not null default now(), seen_at timestamptz,
  unique (user_id, id)
);
alter table evidence add unique (user_id, id);
-- What a partner said about a piece of proof. read_at: when the owner saw it.
create table checks (
  user_id uuid not null, evidence_id uuid not null, partner_id uuid not null,
  verdict text not null check (verdict in ('agree','question')), note text not null default '',
  at timestamptz not null default now(), read_at timestamptz,
  primary key (evidence_id, partner_id),
  foreign key (user_id, evidence_id) references evidence(user_id, id) on delete cascade,
  foreign key (user_id, partner_id) references partners(user_id, id) on delete cascade
);
create index on checks(user_id) where read_at is null;

-- Files can live in a private bucket. key then says where, and data is empty. Small previews stay here.
alter table files alter column data drop not null, add column key text unique, add constraint files_have_content check (data is not null or key is not null);
alter table plan_files alter column data drop not null, add column key text unique, add constraint plan_files_have_content check (data is not null or key is not null);
-- How much a person changed and uploaded on a day. One account cannot use up what everyone shares.
create table usage (
  user_id uuid not null references users(id) on delete cascade, day date not null,
  changes int not null default 0, uploads int not null default 0,
  primary key (user_id, day)
);
-- What is left to remove after an account was deleted: files that could not be reached, and sign-ins that only the owner of the site can delete.
create table leftovers (kind text not null check (kind in ('files','sign-in')), ref text not null, at timestamptz not null default now(), primary key (kind, ref));
-- What went wrong on the server. The host keeps its own log for an hour only.
create table problems (id bigint generated always as identity primary key, at timestamptz not null default now(), place text not null, message text not null);
