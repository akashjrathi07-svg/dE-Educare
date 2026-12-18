-- MBA-CET Hackathon 2027: partner colleges (each with a code and QR link) and registrations from the website.
create table if not exists hk_colleges (
  code text primary key check (code ~ '^HK-[A-Z0-9]{2,12}$'),
  name text not null,
  city text,
  round_at timestamptz,                 -- college round date fixed with the college
  contact text,                         -- coordinator / TPO, for staff
  active boolean not null default true,
  created_at timestamptz not null default now()
);

create table if not exists hk_registrations (
  id uuid primary key default gen_random_uuid(),
  phone text unique not null,           -- +91XXXXXXXXXX, the same form as users.phone
  name text not null,
  email text,
  college_code text references hk_colleges(code) on update cascade on delete set null,
  college_name text not null,           -- partner name, or what the student typed under "Others"
  degree text,
  year text,
  cet27 text,                           -- Yes / Not sure
  other_exams text[] not null default '{}',
  consent boolean not null default false,
  source text not null default 'website', -- qr, website, referral, class, online
  ref text,                             -- who referred them, if anyone
  level_joined int not null default 1 check (level_joined between 1 and 3),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists hk_registrations_college on hk_registrations (college_code);
create index if not exists hk_registrations_created on hk_registrations (created_at desc);

-- Which level is open for new sign-ups, and which test is each hackathon mock.
insert into app_settings (key, value) values ('hk_level', '1') on conflict (key) do nothing;
insert into app_settings (key, value) values ('hk_tests', '{}') on conflict (key) do nothing;

-- Only the portal server reads these (no public API access).
alter table hk_colleges enable row level security;
alter table hk_registrations enable row level security;

insert into schema_migrations (name) values ('023_hackathon') on conflict do nothing;
