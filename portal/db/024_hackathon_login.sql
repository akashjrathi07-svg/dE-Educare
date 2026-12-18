-- Hackathon sign-ups go straight into the portal. A new account made from the website form is signed in
-- once without an OTP; the first OTP login later proves the number and signs out every earlier session.
alter table users add column if not exists phone_verified_at timestamptz;
update users set phone_verified_at = coalesce(last_active_at, created_at) where phone_verified_at is null and phone not like 'deleted:%';

create table if not exists hk_login_tokens (
  token_hash text primary key,
  user_id uuid not null references users(id) on delete cascade,
  expires_at timestamptz not null,
  used_at timestamptz
);
alter table hk_login_tokens enable row level security;

-- Team follow-up: called / messaged, added to the WhatsApp or Instagram group, notes.
alter table hk_registrations add column if not exists contacted_at timestamptz;
alter table hk_registrations add column if not exists group_at timestamptz;
alter table hk_registrations add column if not exists notes text;

-- The hackathon WhatsApp group link students see in the portal (Admin → CET Hackathon → Set-up).
insert into app_settings (key, value) values ('hk_group', '') on conflict (key) do nothing;

insert into schema_migrations (name) values ('024_hackathon_login') on conflict do nothing;
