create table if not exists profiles (
  user_id text primary key,
  display_name text not null default '',
  referral_code text not null unique,
  referred_by text,
  referred_at timestamptz,
  is_admin boolean not null default false,
  created_at timestamptz not null default now()
);

create table if not exists listings (
  id serial primary key,
  host_id text not null,
  title text not null,
  category text not null,
  description text not null,
  place text not null,
  region text not null,
  lat double precision not null,
  lng double precision not null,
  depth_ft integer not null,
  length_ft integer not null,
  width_ft integer not null,
  amenities text not null default '',
  rules text not null default '',
  daily_cents integer not null,
  weekly_cents integer not null,
  monthly_cents integer not null,
  photo text not null,
  active boolean not null default true,
  sample boolean not null default false,
  created_at timestamptz not null default now()
);

create index if not exists listings_category_idx on listings (category);
create index if not exists listings_host_idx on listings (host_id);

create table if not exists blocked_dates (
  listing_id integer not null references listings (id) on delete cascade,
  day date not null,
  primary key (listing_id, day)
);

create table if not exists bookings (
  id serial primary key,
  listing_id integer not null references listings (id),
  renter_id text not null,
  host_id text not null,
  start_date date not null,
  end_date date not null,
  nights integer not null,
  total_cents integer not null,
  fee_cents integer not null,
  payout_cents integer not null,
  referral_cents integer not null default 0,
  referrer_id text,
  status text not null,
  pay_status text not null,
  card_last4 text not null,
  card_brand text not null,
  note text not null default '',
  stripe_id text,
  payout_on date,
  created_at timestamptz not null default now()
);

create index if not exists bookings_renter_idx on bookings (renter_id);
create index if not exists bookings_host_idx on bookings (host_id);
create index if not exists bookings_listing_idx on bookings (listing_id);

create table if not exists messages (
  id serial primary key,
  booking_id integer not null references bookings (id) on delete cascade,
  sender_id text not null,
  body text not null,
  created_at timestamptz not null default now()
);

create index if not exists messages_booking_idx on messages (booking_id);

create table if not exists reviews (
  id serial primary key,
  booking_id integer not null unique references bookings (id),
  listing_id integer not null,
  author_id text not null,
  rating integer not null,
  body text not null,
  created_at timestamptz not null default now()
);

insert into profiles (user_id, display_name, referral_code, is_admin)
values
  ('seed-harbor', 'Harbor Host', 'RAD-HARBOR', false),
  ('seed-guest', 'Avery Lane', 'RAD-GUEST', false)
on conflict (user_id) do nothing;

insert into listings (
  host_id, title, category, description, place, region, lat, lng,
  depth_ft, length_ft, width_ft, amenities, rules,
  daily_cents, weekly_cents, monthly_cents, photo, active, sample
)
select * from (values
  (
    'seed-harbor',
    'Cypress Cover Slip on Cane River',
    'dock',
    'A quiet covered slip under cypress, a few minutes from downtown Natchitoches. Tie up for the weekend or leave the boat for the month. The piling has power and an orange ring if you need it.',
    'Cane River',
    'Natchitoches, LA',
    31.755, -93.086,
    8, 30, 12,
    'Shore power · Covered · Parking · Overnight OK',
    'No wake in the slip. Quiet hours after 9. Host meets you the first time.',
    8500, 48000, 160000,
    '/listings/dock-slip.jpg',
    true, true
  ),
  (
    'seed-harbor',
    '22-foot Party Pontoon at Toledo Bend',
    'pontoon',
    'Navy bimini, orange jackets, and a full tank to start the day. The pontoon lives on a private dock at Toledo Bend — pick it up in the morning and be back by dark, or keep it overnight.',
    'Toledo Bend',
    'Many, LA',
    31.45, -93.70,
    3, 22, 8,
    'Life jackets · Fuel nearby · Covered · Parking',
    'Back by sunset unless you booked overnight. No beaching on private lawns. Cooler welcome, glass is not.',
    32000, 176000, 560000,
    '/listings/pontoon.jpg',
    true, true
  ),
  (
    'seed-harbor',
    'Spark Jet Ski — Grand Isle',
    'jetski',
    'A late-model jet ski staged at a Grand Isle dock. Life jacket is on the seat. Best on a falling tide when the flats are still readable.',
    'Grand Isle',
    'Grand Isle, LA',
    29.236, -89.987,
    2, 11, 4,
    'Life jackets · Fuel nearby · Parking',
    'Stay inside the marked channel. Return with the same fuel level you found, or pay the posted top-off.',
    18900, 98000, 320000,
    '/listings/jetski.jpg',
    true, true
  ),
  (
    'seed-harbor',
    '18-foot Center Console, Cane River',
    'boat',
    'A simple center console for two or three. Pole, troll, and a dry well. The dock is easy to find from the Williams Avenue bridge.',
    'Cane River',
    'Natchitoches, LA',
    31.748, -93.091,
    2, 18, 6,
    'Life jackets · Parking · Fish cleaning',
    'No more than three aboard. Wash the deck before you leave. Night fishing is fine if the lights stay low.',
    14500, 78000, 240000,
    '/listings/skiff.jpg',
    true, true
  ),
  (
    'seed-harbor',
    'Private Mooring, Mandeville',
    'buoy',
    'A single orange mooring ball in a protected pocket off Lake Pontchartrain. Swing room is marked. Dinghy to the public launch a short paddle away.',
    'Lake Pontchartrain',
    'Mandeville, LA',
    30.358, -90.065,
    10, 28, 28,
    'Overnight OK · Restroom',
    'One boat on the ball. Do not raft up. Holding tank stays closed.',
    3500, 18000, 62000,
    '/listings/buoy.jpg',
    true, true
  ),
  (
    'seed-harbor',
    'Deep-Water Sunset Slip, Toledo Bend',
    'dock',
    'Forty feet of deep water with a long pier and a wide approach. Built for a bigger cruiser that does not want a tight marina fairway.',
    'Toledo Bend',
    'Many, LA',
    31.462, -93.688,
    12, 40, 14,
    'Shore power · Water hookup · Parking · Overnight OK',
    'Approach from the south. No grilling on the pier. Dogs on a leash.',
    12000, 68000, 220000,
    '/listings/sunset-slip.jpg',
    true, true
  ),
  (
    'seed-harbor',
    'Cove Mooring Field, Orange Beach',
    'buoy',
    'A small field of mooring buoys in a tree-lined cove just inside the pass. Pick any open ball. The harbor launch is a ten-minute idle.',
    'Orange Beach',
    'Orange Beach, AL',
    30.270, -87.580,
    14, 30, 30,
    'Overnight OK · Fuel nearby · Restroom',
    'First come on an open ball. Rafting only with both skippers aboard. Music down after 10.',
    4500, 24000, 78000,
    '/listings/buoy-cove.jpg',
    true, true
  ),
  (
    'seed-harbor',
    'Covered Marina Berth, Lake Charles',
    'dock',
    'A numbered covered berth in a tidy marina row. Shore power, a locked gate, and a parking spot with your slip number on it.',
    'Lake Charles',
    'Lake Charles, LA',
    30.226, -93.217,
    9, 32, 12,
    'Shore power · Water hookup · Covered · Wi-Fi · Parking · Restroom',
    'Gate code arrives after approval. No liveaboard. Pump-out is at the fuel dock.',
    9500, 52000, 175000,
    '/listings/marina.jpg',
    true, true
  )
) as seed (
  host_id, title, category, description, place, region, lat, lng,
  depth_ft, length_ft, width_ft, amenities, rules,
  daily_cents, weekly_cents, monthly_cents, photo, active, sample
)
where not exists (select 1 from listings);

insert into blocked_dates (listing_id, day)
select l.id, d::date
from listings l
cross join (values ('2026-12-24'), ('2026-12-25'), ('2026-12-31'), ('2027-01-01')) as days(d)
where l.title = 'Cypress Cover Slip on Cane River'
on conflict do nothing;

insert into bookings (
  listing_id, renter_id, host_id, start_date, end_date, nights,
  total_cents, fee_cents, payout_cents, referral_cents, status, pay_status,
  card_last4, card_brand, note, payout_on
)
select l.id, 'seed-guest', 'seed-harbor', '2026-08-01', '2026-08-03', 2,
  64000, 9600, 54400, 0, 'approved', 'paid', '4242', 'visa',
  'Weekend on the lake.', '2026-08-04'
from listings l
where l.title = '22-foot Party Pontoon at Toledo Bend'
  and not exists (select 1 from bookings);

insert into bookings (
  listing_id, renter_id, host_id, start_date, end_date, nights,
  total_cents, fee_cents, payout_cents, referral_cents, status, pay_status,
  card_last4, card_brand, note, payout_on
)
select l.id, 'seed-guest', 'seed-harbor', '2026-07-12', '2026-07-13', 1,
  18900, 2835, 16065, 0, 'approved', 'paid', '1881', 'mastercard',
  'Flat calm morning.', '2026-07-15'
from listings l
where l.title = 'Spark Jet Ski — Grand Isle'
  and not exists (
    select 1 from bookings b where b.listing_id = l.id
  );

insert into reviews (booking_id, listing_id, author_id, rating, body)
select b.id, b.listing_id, 'seed-guest', 5,
  'Clean pontoon, easy dock, and the host answered before we left the ramp.'
from bookings b
join listings l on l.id = b.listing_id
where l.title = '22-foot Party Pontoon at Toledo Bend'
on conflict (booking_id) do nothing;

insert into reviews (booking_id, listing_id, author_id, rating, body)
select b.id, b.listing_id, 'seed-guest', 5,
  'Jet ski was fueled and the slip was simple to find from the highway.'
from bookings b
join listings l on l.id = b.listing_id
where l.title = 'Spark Jet Ski — Grand Isle'
on conflict (booking_id) do nothing;
