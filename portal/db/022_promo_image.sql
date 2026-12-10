-- Optional image on a banner or pop-up (uploaded in Admin → Notifications; stored in media).
alter table promos add column if not exists image_url text;
