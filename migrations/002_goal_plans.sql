-- A drawing board for each goal, the pictures placed on it, and each person's saved shapes.
create table goal_plans (
  goal_id uuid primary key,
  user_id uuid not null references users(id) on delete cascade,
  version int not null check (version > 0), -- goes up by one with every save, so two devices cannot overwrite each other unnoticed
  elements text not null,                   -- the drawing as JSON, always read and written whole
  background text not null, grid boolean not null, shapes int not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  foreign key (user_id, goal_id) references goals(user_id, id) on delete cascade
);
create table plan_files (
  goal_id uuid not null, id text not null,
  user_id uuid not null references users(id) on delete cascade,
  mime text not null, size int not null, data bytea not null,
  created_at timestamptz not null default now(),
  primary key (goal_id, id),
  foreign key (user_id, goal_id) references goals(user_id, id) on delete cascade
);
create table plan_library (
  user_id uuid primary key references users(id) on delete cascade,
  items text not null,
  updated_at timestamptz not null default now()
);
