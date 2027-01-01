-- When and where a task will be done. A plan tied to a concrete moment is kept more often than one that is not.
alter table tasks add column cue text not null default '';
-- An account can belong to Neon Auth. Its password then lives there and is no longer stored here.
alter table users add column auth_id text unique;
alter table users add column email_confirmed boolean not null default false;
alter table users alter column password_hash drop not null;
alter table users add constraint users_can_sign_in check (password_hash is not null or auth_id is not null);
