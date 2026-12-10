-- Push notifications (free Web Push: browsers and the Android app) and in-portal banners / pop-ups.

-- One row per device that allowed notifications.
create table if not exists push_subscriptions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references users(id) on delete cascade,
  endpoint text not null unique,
  p256dh text not null,
  auth text not null,
  user_agent text,
  created_at timestamptz not null default now(),
  last_sent_at timestamptz,
  fails int not null default 0
);
create index if not exists push_subscriptions_user on push_subscriptions(user_id);

-- Pushes sent from Admin → Notifications, and the automatic daily-test reminder (kind 'daily', one per exam per day).
-- audience: {"exam": "SNAP", "hasPlan": "<course id>", "notPlan": "<course id>"}; every key optional.
create table if not exists notifications (
  id uuid primary key default gen_random_uuid(),
  kind text not null default 'push' check (kind in ('push', 'daily')),
  day_key text unique,
  title text not null,
  body text not null default '',
  url text not null default '/',
  audience jsonb not null default '{}'::jsonb,
  send_at timestamptz not null default now(),
  status text not null default 'scheduled' check (status in ('scheduled', 'sending', 'sent', 'cancelled')),
  sent_at timestamptz,
  recipients int not null default 0,
  delivered int not null default 0,
  clicks int not null default 0,
  created_by uuid references users(id) on delete set null,
  created_at timestamptz not null default now()
);
create index if not exists notifications_due on notifications(send_at) where status = 'scheduled';

-- Banners and pop-ups inside the portal. places: dashboard, tests, results, practice, daily, plans.
create table if not exists promos (
  id uuid primary key default gen_random_uuid(),
  kind text not null check (kind in ('banner', 'popup')),
  title text not null,
  body text not null default '',
  cta text not null default 'Know more',
  url text not null,
  places text[] not null default '{dashboard}',
  audience jsonb not null default '{}'::jsonb,
  starts_at timestamptz,
  ends_at timestamptz,
  active boolean not null default false,
  views int not null default 0,
  clicks int not null default 0,
  closes int not null default 0,
  created_by uuid references users(id) on delete set null,
  created_at timestamptz not null default now()
);

alter table push_subscriptions enable row level security;
alter table notifications enable row level security;
alter table promos enable row level security;
