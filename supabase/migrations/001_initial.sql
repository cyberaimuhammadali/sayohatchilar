-- ============================================================
-- SayohatUz — Supabase Database Schema
-- Migration: 001_initial
-- ============================================================

-- Enable extensions
create extension if not exists "uuid-ossp";
create extension if not exists "postgis";
create extension if not exists "pg_trgm";   -- full-text trigram search

-- ============================================================
-- USERS (extends Supabase auth.users)
-- ============================================================
create table public.profiles (
  id            uuid primary key references auth.users(id) on delete cascade,
  username      text unique not null,
  full_name     text,
  avatar_url    text,
  bio           text,
  website       text,
  location      text,
  is_verified   boolean default false,
  is_private    boolean default false,
  created_at    timestamptz default now(),
  updated_at    timestamptz default now()
);

-- Triggers: auto-create profile on signup
create or replace function public.handle_new_user()
returns trigger language plpgsql security definer as $$
begin
  insert into public.profiles (id, username, full_name, avatar_url)
  values (
    new.id,
    coalesce(new.raw_user_meta_data->>'username', split_part(new.email, '@', 1)),
    coalesce(new.raw_user_meta_data->>'full_name', ''),
    coalesce(new.raw_user_meta_data->>'avatar_url', '')
  );
  return new;
end;
$$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute procedure public.handle_new_user();

-- ============================================================
-- FOLLOWS
-- ============================================================
create table public.follows (
  follower_id   uuid not null references public.profiles(id) on delete cascade,
  following_id  uuid not null references public.profiles(id) on delete cascade,
  created_at    timestamptz default now(),
  primary key (follower_id, following_id),
  check (follower_id <> following_id)
);

create index idx_follows_follower on public.follows(follower_id);
create index idx_follows_following on public.follows(following_id);

-- ============================================================
-- PLACES
-- ============================================================
create type place_category as enum (
  'tog', 'daryo', 'kol', 'shahar_korinishi',
  'arxitektura', 'bozor', 'restoran', 'mehmonxona', 'dam_olish'
);

create table public.places (
  id            uuid primary key default uuid_generate_v4(),
  name          text not null,
  name_uz       text,
  name_ru       text,
  name_en       text,
  slug          text unique,
  description   text,
  category      place_category not null,
  location      geography(Point, 4326) not null,
  address       text,
  region        text,           -- viloyat
  district      text,           -- tuman
  is_verified   boolean default false,
  is_active     boolean default true,
  avg_rating    numeric(3,2) default 0,
  review_count  integer default 0,
  visit_count   integer default 0,
  created_by    uuid references public.profiles(id) on delete set null,
  created_at    timestamptz default now(),
  updated_at    timestamptz default now()
);

-- Geospatial index
create index idx_places_location on public.places using gist(location);
create index idx_places_category on public.places(category);
create index idx_places_region on public.places(region);
-- Full-text search
create index idx_places_name_trgm on public.places using gin(name gin_trgm_ops);

-- Auto slug
create or replace function generate_slug(name text)
returns text language plpgsql as $$
begin
  return lower(regexp_replace(trim(name), '[^a-zA-Z0-9\u0400-\u04FF]+', '-', 'g'));
end;
$$;

-- ============================================================
-- PLACE PHOTOS
-- ============================================================
create table public.place_photos (
  id            uuid primary key default uuid_generate_v4(),
  place_id      uuid not null references public.places(id) on delete cascade,
  url           text not null,              -- Supabase Storage URL
  thumbnail_url text,
  caption       text,
  is_cover      boolean default false,
  uploaded_by   uuid references public.profiles(id) on delete set null,
  created_at    timestamptz default now()
);

create index idx_place_photos_place on public.place_photos(place_id);

-- ============================================================
-- PLACE REVIEWS
-- ============================================================
create table public.place_reviews (
  id         uuid primary key default uuid_generate_v4(),
  place_id   uuid not null references public.places(id) on delete cascade,
  user_id    uuid not null references public.profiles(id) on delete cascade,
  rating     smallint not null check (rating between 1 and 5),
  comment    text,
  photos     text[],
  created_at timestamptz default now(),
  updated_at timestamptz default now(),
  unique (place_id, user_id)
);

create index idx_reviews_place on public.place_reviews(place_id);

-- Update avg_rating on review insert/update/delete
create or replace function update_place_rating()
returns trigger language plpgsql as $$
begin
  update public.places
  set
    avg_rating   = (select avg(rating) from public.place_reviews where place_id = coalesce(new.place_id, old.place_id)),
    review_count = (select count(*)    from public.place_reviews where place_id = coalesce(new.place_id, old.place_id))
  where id = coalesce(new.place_id, old.place_id);
  return coalesce(new, old);
end;
$$;

create trigger trg_place_rating
  after insert or update or delete on public.place_reviews
  for each row execute procedure update_place_rating();

-- ============================================================
-- POSTS (social feed)
-- ============================================================
create table public.posts (
  id           uuid primary key default uuid_generate_v4(),
  user_id      uuid not null references public.profiles(id) on delete cascade,
  place_id     uuid references public.places(id) on delete set null,
  caption      text,
  media_urls   text[] not null default '{}',
  hashtags     text[] default '{}',
  like_count   integer default 0,
  comment_count integer default 0,
  save_count   integer default 0,
  is_story     boolean default false,    -- 24h story
  expires_at   timestamptz,             -- null = permanent post
  created_at   timestamptz default now()
);

create index idx_posts_user on public.posts(user_id);
create index idx_posts_place on public.posts(place_id);
create index idx_posts_created on public.posts(created_at desc);
create index idx_posts_hashtags on public.posts using gin(hashtags);

-- ============================================================
-- LIKES / SAVES / COMMENTS
-- ============================================================
create table public.likes (
  post_id    uuid not null references public.posts(id) on delete cascade,
  user_id    uuid not null references public.profiles(id) on delete cascade,
  created_at timestamptz default now(),
  primary key (post_id, user_id)
);

create table public.saves (
  post_id    uuid not null references public.posts(id) on delete cascade,
  user_id    uuid not null references public.profiles(id) on delete cascade,
  created_at timestamptz default now(),
  primary key (post_id, user_id)
);

create table public.comments (
  id         uuid primary key default uuid_generate_v4(),
  post_id    uuid not null references public.posts(id) on delete cascade,
  user_id    uuid not null references public.profiles(id) on delete cascade,
  parent_id  uuid references public.comments(id) on delete cascade,
  body       text not null,
  created_at timestamptz default now()
);

create index idx_comments_post on public.comments(post_id);

-- Keep counters in sync
create or replace function sync_post_counts()
returns trigger language plpgsql as $$
declare v_post_id uuid;
begin
  v_post_id := coalesce(new.post_id, old.post_id);
  update public.posts set
    like_count    = (select count(*) from public.likes    where post_id = v_post_id),
    save_count    = (select count(*) from public.saves    where post_id = v_post_id),
    comment_count = (select count(*) from public.comments where post_id = v_post_id)
  where id = v_post_id;
  return coalesce(new, old);
end;
$$;

create trigger trg_like_count    after insert or delete on public.likes    for each row execute procedure sync_post_counts();
create trigger trg_save_count    after insert or delete on public.saves    for each row execute procedure sync_post_counts();
create trigger trg_comment_count after insert or delete on public.comments for each row execute procedure sync_post_counts();

-- ============================================================
-- GROUPS
-- ============================================================
create table public.groups (
  id           uuid primary key default uuid_generate_v4(),
  name         text not null,
  slug         text unique not null,
  logo_url     text,
  cover_url    text,
  description  text,
  is_private   boolean default false,
  region       text,
  member_count integer default 1,
  trip_count   integer default 0,
  owner_id     uuid not null references public.profiles(id) on delete cascade,
  created_at   timestamptz default now(),
  updated_at   timestamptz default now()
);

create index idx_groups_slug on public.groups(slug);
create index idx_groups_owner on public.groups(owner_id);

-- ============================================================
-- GROUP MEMBERS
-- ============================================================
create type member_role as enum ('admin', 'moderator', 'member');
create type member_status as enum ('pending', 'approved', 'rejected', 'banned');

create table public.group_members (
  group_id   uuid not null references public.groups(id) on delete cascade,
  user_id    uuid not null references public.profiles(id) on delete cascade,
  role       member_role default 'member',
  status     member_status default 'approved',
  joined_at  timestamptz default now(),
  primary key (group_id, user_id)
);

create index idx_group_members_user on public.group_members(user_id);

-- ============================================================
-- TRIPS
-- ============================================================
create type trip_status as enum ('draft', 'published', 'ongoing', 'completed', 'cancelled');
create type trip_difficulty as enum ('oson', 'orta', 'qiyin', 'ekstremal');

create table public.trips (
  id            uuid primary key default uuid_generate_v4(),
  group_id      uuid not null references public.groups(id) on delete cascade,
  title         text not null,
  description   text,
  cover_url     text,
  start_date    date not null,
  end_date      date not null,
  max_members   integer not null default 20,
  enrolled_count integer default 0,
  price         integer default 0,           -- so'm
  difficulty    trip_difficulty default 'orta',
  route_geojson jsonb,                       -- GeoJSON LineString
  waypoints     jsonb[],                     -- [{name, lat, lng}]
  meeting_point text,
  status        trip_status default 'draft',
  created_by    uuid references public.profiles(id) on delete set null,
  created_at    timestamptz default now(),
  updated_at    timestamptz default now(),
  check (end_date >= start_date),
  check (max_members > 0)
);

create index idx_trips_group on public.trips(group_id);
create index idx_trips_start on public.trips(start_date);
create index idx_trips_status on public.trips(status);

-- ============================================================
-- TRIP ENROLLMENTS
-- ============================================================
create type enrollment_status as enum ('pending', 'approved', 'rejected', 'cancelled');

create table public.trip_enrollments (
  trip_id    uuid not null references public.trips(id) on delete cascade,
  user_id    uuid not null references public.profiles(id) on delete cascade,
  status     enrollment_status default 'pending',
  note       text,
  created_at timestamptz default now(),
  updated_at timestamptz default now(),
  primary key (trip_id, user_id)
);

-- Update enrolled_count
create or replace function sync_trip_enrollment_count()
returns trigger language plpgsql as $$
begin
  update public.trips set
    enrolled_count = (
      select count(*) from public.trip_enrollments
      where trip_id = coalesce(new.trip_id, old.trip_id)
        and status = 'approved'
    )
  where id = coalesce(new.trip_id, old.trip_id);
  return coalesce(new, old);
end;
$$;

create trigger trg_enrollment_count
  after insert or update or delete on public.trip_enrollments
  for each row execute procedure sync_trip_enrollment_count();

-- ============================================================
-- NOTIFICATIONS
-- ============================================================
create type notif_type as enum (
  'like', 'comment', 'follow', 'trip_approved', 'trip_new',
  'group_invite', 'group_request', 'mention'
);

create table public.notifications (
  id         uuid primary key default uuid_generate_v4(),
  user_id    uuid not null references public.profiles(id) on delete cascade,
  actor_id   uuid references public.profiles(id) on delete set null,
  type       notif_type not null,
  entity_id  uuid,              -- post_id, trip_id, group_id etc.
  message    text,
  is_read    boolean default false,
  created_at timestamptz default now()
);

create index idx_notif_user on public.notifications(user_id, is_read, created_at desc);

-- ============================================================
-- COLLECTIONS (bucket list)
-- ============================================================
create table public.collections (
  id         uuid primary key default uuid_generate_v4(),
  user_id    uuid not null references public.profiles(id) on delete cascade,
  name       text not null default 'Ko''rmoqchi joylar',
  is_default boolean default false,
  created_at timestamptz default now()
);

create table public.collection_places (
  collection_id uuid not null references public.collections(id) on delete cascade,
  place_id      uuid not null references public.places(id) on delete cascade,
  added_at      timestamptz default now(),
  primary key (collection_id, place_id)
);

-- ============================================================
-- CHAT MESSAGES (for group chat — stored in Supabase Realtime)
-- ============================================================
create table public.chat_messages (
  id         uuid primary key default uuid_generate_v4(),
  group_id   uuid not null references public.groups(id) on delete cascade,
  user_id    uuid not null references public.profiles(id) on delete cascade,
  body       text,
  media_url  text,
  reply_to   uuid references public.chat_messages(id),
  created_at timestamptz default now()
);

create index idx_chat_group on public.chat_messages(group_id, created_at desc);

-- ============================================================
-- ROW LEVEL SECURITY (RLS)
-- ============================================================

alter table public.profiles        enable row level security;
alter table public.places          enable row level security;
alter table public.place_photos    enable row level security;
alter table public.place_reviews   enable row level security;
alter table public.posts           enable row level security;
alter table public.likes           enable row level security;
alter table public.saves           enable row level security;
alter table public.comments        enable row level security;
alter table public.follows         enable row level security;
alter table public.groups          enable row level security;
alter table public.group_members   enable row level security;
alter table public.trips           enable row level security;
alter table public.trip_enrollments enable row level security;
alter table public.notifications   enable row level security;
alter table public.collections     enable row level security;
alter table public.collection_places enable row level security;
alter table public.chat_messages   enable row level security;

-- PROFILES policies
create policy "profiles: public read"  on public.profiles for select using (true);
create policy "profiles: own update"   on public.profiles for update using (auth.uid() = id);

-- PLACES policies
create policy "places: public read"    on public.places for select using (is_active = true);
create policy "places: auth insert"    on public.places for insert with check (auth.uid() is not null);
create policy "places: own update"     on public.places for update using (auth.uid() = created_by);

-- POSTS policies
create policy "posts: public read"     on public.posts for select using (true);
create policy "posts: auth insert"     on public.posts for insert with check (auth.uid() = user_id);
create policy "posts: own update"      on public.posts for update using (auth.uid() = user_id);
create policy "posts: own delete"      on public.posts for delete using (auth.uid() = user_id);

-- LIKES/SAVES policies
create policy "likes: public read"     on public.likes for select using (true);
create policy "likes: auth insert"     on public.likes for insert with check (auth.uid() = user_id);
create policy "likes: own delete"      on public.likes for delete using (auth.uid() = user_id);
create policy "saves: public read"     on public.saves for select using (true);
create policy "saves: auth insert"     on public.saves for insert with check (auth.uid() = user_id);
create policy "saves: own delete"      on public.saves for delete using (auth.uid() = user_id);

-- COMMENTS policies
create policy "comments: public read"  on public.comments for select using (true);
create policy "comments: auth insert"  on public.comments for insert with check (auth.uid() = user_id);
create policy "comments: own delete"   on public.comments for delete using (auth.uid() = user_id);

-- FOLLOWS policies
create policy "follows: public read"   on public.follows for select using (true);
create policy "follows: auth insert"   on public.follows for insert with check (auth.uid() = follower_id);
create policy "follows: own delete"    on public.follows for delete using (auth.uid() = follower_id);

-- GROUPS policies
create policy "groups: public read"    on public.groups for select using (true);
create policy "groups: auth insert"    on public.groups for insert with check (auth.uid() = owner_id);
create policy "groups: admin update"   on public.groups for update using (
  auth.uid() = owner_id or
  exists (select 1 from public.group_members where group_id = id and user_id = auth.uid() and role in ('admin','moderator'))
);

-- GROUP MEMBERS policies
create policy "gm: public read"        on public.group_members for select using (true);
create policy "gm: auth insert"        on public.group_members for insert with check (auth.uid() = user_id);
create policy "gm: own delete"         on public.group_members for delete using (auth.uid() = user_id);

-- TRIPS policies
create policy "trips: public read"     on public.trips for select using (status != 'draft');
create policy "trips: group admin insert" on public.trips for insert with check (
  exists (select 1 from public.group_members where group_id = trips.group_id and user_id = auth.uid() and role in ('admin','moderator'))
);

-- TRIP ENROLLMENTS policies
create policy "te: own read"           on public.trip_enrollments for select using (auth.uid() = user_id);
create policy "te: auth insert"        on public.trip_enrollments for insert with check (auth.uid() = user_id);
create policy "te: own update"         on public.trip_enrollments for update using (auth.uid() = user_id);

-- NOTIFICATIONS policies
create policy "notif: own read"        on public.notifications for select using (auth.uid() = user_id);
create policy "notif: own update"      on public.notifications for update using (auth.uid() = user_id);

-- CHAT policies
create policy "chat: member read"      on public.chat_messages for select using (
  exists (select 1 from public.group_members where group_id = chat_messages.group_id and user_id = auth.uid() and status = 'approved')
);
create policy "chat: member insert"    on public.chat_messages for insert with check (
  auth.uid() = user_id and
  exists (select 1 from public.group_members where group_id = chat_messages.group_id and user_id = auth.uid() and status = 'approved')
);

-- ============================================================
-- HELPER VIEWS
-- ============================================================

-- Feed view: posts with author info + place info
create or replace view public.feed_posts as
select
  p.*,
  pr.username, pr.full_name, pr.avatar_url,
  pl.name as place_name, pl.category as place_category, pl.region as place_region
from public.posts p
join public.profiles pr on pr.id = p.user_id
left join public.places pl on pl.id = p.place_id;

-- Nearby places function
create or replace function public.nearby_places(
  lat   double precision,
  lng   double precision,
  radius_km integer default 50,
  cat   text default null
)
returns table (
  id uuid, name text, category place_category,
  avg_rating numeric, visit_count integer,
  distance_m double precision
)
language sql stable as $$
  select
    id, name, category, avg_rating, visit_count,
    st_distance(location::geography, st_makepoint(lng, lat)::geography) as distance_m
  from public.places
  where
    is_active = true and
    st_dwithin(location::geography, st_makepoint(lng, lat)::geography, radius_km * 1000) and
    (cat is null or category::text = cat)
  order by distance_m;
$$;

-- ============================================================
-- STORAGE BUCKETS (run via Supabase dashboard or API)
-- ============================================================
-- insert into storage.buckets (id, name, public) values ('avatars', 'avatars', true);
-- insert into storage.buckets (id, name, public) values ('place-photos', 'place-photos', true);
-- insert into storage.buckets (id, name, public) values ('post-media', 'post-media', true);
-- insert into storage.buckets (id, name, public) values ('group-assets', 'group-assets', true);
-- insert into storage.buckets (id, name, public) values ('trip-covers', 'trip-covers', true);
