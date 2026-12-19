import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { getSql } from "@/lib/db";
import { authMiddleware } from "@/lib/auth/middleware";
import { CATEGORIES, PHOTOS, type Listing } from "@/lib/rent/catalog";
import { addIsoDays, eachNight, nightsBetween, quoteStay, referralCut } from "@/lib/rent/pricing";

const categoryIds = CATEGORIES.map((c) => c.id) as [string, ...string[]];

const listingColumns = `
  l.id,
  l.host_id as "hostId",
  l.title,
  l.category,
  l.description,
  l.place,
  l.region,
  l.address,
  l.lat,
  l.lng,
  l.depth_ft as "depthFt",
  l.length_ft as "lengthFt",
  l.width_ft as "widthFt",
  l.amenities,
  l.rules,
  l.daily_cents as "dailyCents",
  l.weekly_cents as "weeklyCents",
  l.monthly_cents as "monthlyCents",
  l.photo,
  l.active,
  l.sample,
  coalesce(rv.rating, 0)::float8 as rating,
  coalesce(rv.reviews, 0)::int as "reviewCount"
`;

const listingFrom = `
  from listings l
  left join (
    select listing_id, avg(rating)::float8 as rating, count(*)::int as reviews
    from reviews
    group by listing_id
  ) rv on rv.listing_id = l.id
`;

export type Profile = {
  userId: string;
  displayName: string;
  referralCode: string;
  referredBy: string | null;
  referredAt: string | null;
  isAdmin: boolean;
};

function codeAlphabet() {
  const alphabet = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  const bytes = new Uint8Array(6);
  crypto.getRandomValues(bytes);
  let out = "RAD-";
  for (const byte of bytes) out += alphabet[byte % alphabet.length];
  return out;
}

const profileSelect = `
  user_id as "userId",
  display_name as "displayName",
  referral_code as "referralCode",
  referred_by as "referredBy",
  to_char(referred_at at time zone 'utc', 'YYYY-MM-DD"T"HH24:MI:SS"Z"') as "referredAt",
  is_admin as "isAdmin"
`;

export const searchListings = createServerFn({ method: "POST" })
  .validator((input: unknown) =>
    z
      .object({
        q: z.string().max(80).default(""),
        category: z.string().default(""),
        start: z.string().default(""),
        end: z.string().default(""),
        minDepth: z.coerce.number().min(0).max(200).default(0),
        minLength: z.coerce.number().min(0).max(300).default(0),
        minWidth: z.coerce.number().min(0).max(80).default(0),
      })
      .parse(input),
  )
  .handler(async ({ data }) => {
    const sql = await getSql();
    const category = categoryIds.includes(data.category) ? data.category : "";
    const q = data.q.trim();
    const like = `%${q.replace(/[%_]/g, "")}%`;
    const hasDates = /^\d{4}-\d{2}-\d{2}$/.test(data.start) && /^\d{4}-\d{2}-\d{2}$/.test(data.end) && data.end > data.start;
    const start = hasDates ? data.start : "1900-01-01";
    const end = hasDates ? data.end : "1900-01-02";
    const found = await sql.query<Listing>(
      `select ${listingColumns} ${listingFrom}
       where l.active = true
         and ($1 = '' or l.category = $1)
         and ($2 = '' or l.title ilike $3 or l.place ilike $3 or l.region ilike $3 or l.address ilike $3)
         and l.depth_ft >= $4
         and l.length_ft >= $5
         and l.width_ft >= $6
         and not exists (
           select 1 from bookings b
           where b.listing_id = l.id
             and b.status in ('requested', 'approved')
             and b.start_date < $8::date
             and b.end_date > $7::date
         )
         and not exists (
           select 1 from blocked_dates d
           where d.listing_id = l.id
             and d.day >= $7::date
             and d.day < $8::date
         )
       order by l.id
       limit 60`,
      [category, q, like, data.minDepth, data.minLength, data.minWidth, start, end],
    );
    return found;
  });

export const getListing = createServerFn({ method: "POST" })
  .validator((input: unknown) => z.object({ id: z.coerce.number().int().positive() }).parse(input))
  .handler(async ({ data }) => {
    const sql = await getSql();
    const rows = await sql.query<Listing>(
      `select ${listingColumns} ${listingFrom} where l.id = $1`,
      [data.id],
    );
    return rows[0] ?? null;
  });

export const getReviews = createServerFn({ method: "POST" })
  .validator((input: unknown) => z.object({ id: z.coerce.number().int().positive() }).parse(input))
  .handler(async ({ data }) => {
    const sql = await getSql();
    return sql.query<{
      id: number;
      rating: number;
      body: string;
      author: string;
      createdAt: string;
    }>(
      `select r.id, r.rating, r.body,
              coalesce(p.display_name, 'Guest') as author,
              to_char(r.created_at at time zone 'utc', 'YYYY-MM-DD') as "createdAt"
       from reviews r
       left join profiles p on p.user_id = r.author_id
       where r.listing_id = $1
       order by r.id desc`,
      [data.id],
    );
  });

export const getCalendar = createServerFn({ method: "POST" })
  .validator((input: unknown) => z.object({ id: z.coerce.number().int().positive() }).parse(input))
  .handler(async ({ data }) => {
    const sql = await getSql();
    const stays = await sql.query<{ startDate: string; endDate: string }>(
      `select start_date::text as "startDate", end_date::text as "endDate"
       from bookings
       where listing_id = $1 and status in ('requested', 'approved')`,
      [data.id],
    );
    const blocked = await sql.query<{ day: string }>(
      `select day::text as day from blocked_dates where listing_id = $1 order by day`,
      [data.id],
    );
    const booked = stays.flatMap((stay) => eachNight(stay.startDate, stay.endDate));
    return { booked, blocked: blocked.map((row) => row.day) };
  });

export const ensureProfile = createServerFn({ method: "POST" })
  .validator((input: unknown) =>
    z
      .object({
        displayName: z.string().max(80).default(""),
        referralCode: z.string().max(20).default(""),
      })
      .parse(input),
  )
  .middleware([authMiddleware])
  .handler(async ({ context, data }) => {
    const sql = await getSql();
    const name = data.displayName.trim() || "Harbor member";
    const existing = await sql.query<Profile>(
      `select ${profileSelect} from profiles where user_id = $1`,
      [context.userId],
    );
    if (existing[0]) {
      if (existing[0].displayName !== name && data.displayName.trim()) {
        const updated = await sql.query<Profile>(
          `update profiles set display_name = $2 where user_id = $1 returning ${profileSelect}`,
          [context.userId, name],
        );
        return updated[0];
      }
      return existing[0];
    }
    let referredBy: string | null = null;
    const incoming = data.referralCode.trim().toUpperCase();
    if (/^RAD-[A-Z0-9]{4,12}$/.test(incoming)) {
      const ref = await sql.query<{ userId: string }>(
        `select user_id as "userId" from profiles where referral_code = $1`,
        [incoming],
      );
      if (ref[0] && ref[0].userId !== context.userId && ref[0].userId !== "seed-harbor") {
        referredBy = ref[0].userId;
      }
    }
    const admins = await sql.query<{ n: number }>(
      `select count(*)::int as n from profiles where is_admin = true`,
    );
    const isAdmin = (admins[0]?.n ?? 0) === 0;
    for (let attempt = 0; attempt < 5; attempt += 1) {
      const code = codeAlphabet();
      try {
        const created = await sql.query<Profile>(
          `insert into profiles (user_id, display_name, referral_code, referred_by, referred_at, is_admin)
           values ($1, $2, $3, $4, case when $4::text is null then null else now() end, $5)
           returning ${profileSelect}`,
          [context.userId, name, code, referredBy, isAdmin],
        );
        return created[0];
      } catch (error) {
        const message = error instanceof Error ? error.message : "";
        if (!/unique|duplicate/i.test(message) || attempt === 4) throw error;
      }
    }
    throw new Error("Could not open your harbor profile.");
  });

const draftSchema = z.object({
  title: z.string().trim().min(4).max(80),
  category: z.enum(categoryIds),
  description: z.string().trim().min(20).max(2000),
  place: z.string().trim().min(2).max(60),
  region: z.string().trim().min(2).max(60),
  address: z.string().trim().max(160).default(""),
  lat: z.coerce.number().min(-90).max(90),
  lng: z.coerce.number().min(-180).max(180),
  depthFt: z.coerce.number().int().min(0).max(80),
  lengthFt: z.coerce.number().int().min(0).max(120),
  widthFt: z.coerce.number().int().min(0).max(40),
  amenities: z.string().max(400).default(""),
  rules: z.string().max(1000).default(""),
  dailyDollars: z.coerce.number().min(1).max(20000),
  weeklyDollars: z.coerce.number().min(0).max(80000).default(0),
  monthlyDollars: z.coerce.number().min(0).max(200000).default(0),
  photo: z.string(),
  active: z.boolean().default(true),
}).refine((data) => data.category !== "dock" || data.address.length >= 8, {
  message: "Add the street address of the dock or slip.",
  path: ["address"],
});

function dollars(n: number) {
  return Math.round(n * 100);
}

export const createListing = createServerFn({ method: "POST" })
  .validator((input: unknown) => draftSchema.parse(input))
  .middleware([authMiddleware])
  .handler(async ({ context, data }) => {
    if (!PHOTOS.includes(data.photo as (typeof PHOTOS)[number])) {
      throw new Error("Pick a photo from the harbor set.");
    }
    const sql = await getSql();
    const rows = await sql.query<{ id: number }>(
      `insert into listings (
         host_id, title, category, description, place, region, address, lat, lng,
         depth_ft, length_ft, width_ft, amenities, rules,
         daily_cents, weekly_cents, monthly_cents, photo, active, sample
       ) values (
         $1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17,$18,$19,false
       ) returning id`,
      [
        context.userId,
        data.title,
        data.category,
        data.description,
        data.place,
        data.region,
        data.address,
        data.lat,
        data.lng,
        data.depthFt,
        data.lengthFt,
        data.widthFt,
        data.amenities,
        data.rules,
        dollars(data.dailyDollars),
        dollars(data.weeklyDollars),
        dollars(data.monthlyDollars),
        data.photo,
        data.active,
      ],
    );
    return { id: rows[0].id };
  });

export const updateListing = createServerFn({ method: "POST" })
  .validator((input: unknown) => draftSchema.extend({ id: z.coerce.number().int().positive() }).parse(input))
  .middleware([authMiddleware])
  .handler(async ({ context, data }) => {
    if (!PHOTOS.includes(data.photo as (typeof PHOTOS)[number])) {
      throw new Error("Pick a photo from the harbor set.");
    }
    const sql = await getSql();
    const rows = await sql.query<{ id: number }>(
      `update listings set
         title = $3, category = $4, description = $5, place = $6, region = $7,
         address = $8, lat = $9, lng = $10, depth_ft = $11, length_ft = $12, width_ft = $13,
         amenities = $14, rules = $15, daily_cents = $16, weekly_cents = $17,
         monthly_cents = $18, photo = $19, active = $20
       where id = $1 and host_id = $2
       returning id`,
      [
        data.id,
        context.userId,
        data.title,
        data.category,
        data.description,
        data.place,
        data.region,
        data.address,
        data.lat,
        data.lng,
        data.depthFt,
        data.lengthFt,
        data.widthFt,
        data.amenities,
        data.rules,
        dollars(data.dailyDollars),
        dollars(data.weeklyDollars),
        dollars(data.monthlyDollars),
        data.photo,
        data.active,
      ],
    );
    if (!rows[0]) throw new Error("That listing is not yours to edit.");
    return { id: rows[0].id };
  });

export const setListingActive = createServerFn({ method: "POST" })
  .validator((input: unknown) =>
    z.object({ id: z.coerce.number().int().positive(), active: z.boolean() }).parse(input),
  )
  .middleware([authMiddleware])
  .handler(async ({ context, data }) => {
    const sql = await getSql();
    const rows = await sql.query<{ id: number }>(
      `update listings set active = $3
       where id = $1 and (
         host_id = $2
         or exists (select 1 from profiles p where p.user_id = $2 and p.is_admin)
       )
       returning id`,
      [data.id, context.userId, data.active],
    );
    if (!rows[0]) throw new Error("Could not update that listing.");
    return { ok: true };
  });

export const setBlockedDates = createServerFn({ method: "POST" })
  .validator((input: unknown) =>
    z
      .object({
        id: z.coerce.number().int().positive(),
        days: z.array(z.string().regex(/^\d{4}-\d{2}-\d{2}$/)).max(400),
      })
      .parse(input),
  )
  .middleware([authMiddleware])
  .handler(async ({ context, data }) => {
    const sql = await getSql();
    const owned = await sql.query<{ id: number }>(
      `select id from listings where id = $1 and host_id = $2`,
      [data.id, context.userId],
    );
    if (!owned[0]) throw new Error("That listing is not yours.");
    await sql.query(`delete from blocked_dates where listing_id = $1`, [data.id]);
    for (const day of data.days) {
      await sql.query(
        `insert into blocked_dates (listing_id, day) values ($1, $2::date) on conflict do nothing`,
        [data.id, day],
      );
    }
    return { ok: true };
  });

export const myListings = createServerFn({ method: "GET" })
  .middleware([authMiddleware])
  .handler(async ({ context }) => {
    const sql = await getSql();
    return sql.query<Listing>(
      `select ${listingColumns} ${listingFrom} where l.host_id = $1 order by l.id desc`,
      [context.userId],
    );
  });

async function stripeHold(amountCents: number, bookingId: number) {
  const key = process.env.STRIPE_SECRET_KEY;
  if (!key) return null;
  const body = new URLSearchParams({
    amount: String(amountCents),
    currency: "usd",
    capture_method: "manual",
    description: `Rent-A-Dock booking ${bookingId}`,
  });
  body.set("metadata[bookingId]", String(bookingId));
  const res = await fetch("https://api.stripe.com/v1/payment_intents", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${key}`,
      "Content-Type": "application/x-www-form-urlencoded",
    },
    body,
  });
  if (!res.ok) throw new Error("Stripe could not authorize the card hold.");
  const json = (await res.json()) as { id?: string };
  if (!json.id) throw new Error("Stripe could not authorize the card hold.");
  return json.id;
}

export const requestBooking = createServerFn({ method: "POST" })
  .validator((input: unknown) =>
    z
      .object({
        listingId: z.coerce.number().int().positive(),
        start: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
        end: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
        last4: z.string().regex(/^\d{4}$/),
        brand: z.enum(["visa", "mastercard", "amex", "discover", "card"]),
        note: z.string().max(500).default(""),
      })
      .parse(input),
  )
  .middleware([authMiddleware])
  .handler(async ({ context, data }) => {
    const nights = nightsBetween(data.start, data.end);
    if (nights < 1 || nights > 120) throw new Error("Choose a stay between 1 and 120 nights.");
    const sql = await getSql();
    const listings = await sql.query<Listing>(`select ${listingColumns} ${listingFrom} where l.id = $1`, [
      data.listingId,
    ]);
    const listing = listings[0];
    if (!listing || !listing.active) throw new Error("That listing is not open.");
    if (listing.hostId === context.userId) throw new Error("You cannot book your own listing.");
    const clash = await sql.query<{ id: number }>(
      `select id from bookings
       where listing_id = $1 and status in ('requested', 'approved')
         and start_date < $3::date and end_date > $2::date
       union
       select listing_id from blocked_dates
       where listing_id = $1 and day >= $2::date and day < $3::date
       limit 1`,
      [data.listingId, data.start, data.end],
    );
    if (clash[0]) throw new Error("Those dates are already held or blocked.");
    const quote = quoteStay(listing.dailyCents, listing.weeklyCents, listing.monthlyCents, nights);
    if (!quote) throw new Error("Could not price that stay.");
    const profile = await sql.query<{ referredBy: string | null; referredAt: string | null }>(
      `select referred_by as "referredBy",
              to_char(referred_at at time zone 'utc', 'YYYY-MM-DD"T"HH24:MI:SS"Z"') as "referredAt"
       from profiles where user_id = $1`,
      [context.userId],
    );
    const referrer = profile[0]?.referredBy ?? null;
    const referralCents = referrer && profile[0]?.referredAt ? referralCut(quote.feeCents, profile[0].referredAt) : 0;
    const inserted = await sql.query<{ id: number }>(
      `insert into bookings (
         listing_id, renter_id, host_id, start_date, end_date, nights,
         total_cents, fee_cents, payout_cents, referral_cents, referrer_id,
         status, pay_status, card_last4, card_brand, note
       ) values (
         $1,$2,$3,$4::date,$5::date,$6,$7,$8,$9,$10,$11,
         'requested','hold',$12,$13,$14
       ) returning id`,
      [
        listing.id,
        context.userId,
        listing.hostId,
        data.start,
        data.end,
        quote.nights,
        quote.totalCents,
        quote.feeCents,
        quote.payoutCents,
        referralCents,
        referrer,
        data.last4,
        data.brand,
        data.note.trim(),
      ],
    );
    const id = inserted[0].id;
    let stripeId: string | null = null;
    if (process.env.STRIPE_SECRET_KEY) {
      stripeId = await stripeHold(quote.totalCents, id);
      await sql.query(`update bookings set stripe_id = $2 where id = $1`, [id, stripeId]);
    }
    return { id, stripe: Boolean(stripeId) };
  });

async function canTouchBooking(userId: string, bookingId: number) {
  const sql = await getSql();
  const rows = await sql.query<{
    id: number;
    renterId: string;
    hostId: string;
    status: string;
    payStatus: string;
    startDate: string;
  }>(
    `select b.id, b.renter_id as "renterId", b.host_id as "hostId", b.status,
            b.pay_status as "payStatus", b.start_date::text as "startDate"
     from bookings b
     where b.id = $1 and (
       b.renter_id = $2 or b.host_id = $2
       or exists (select 1 from profiles p where p.user_id = $2 and p.is_admin)
     )`,
    [bookingId, userId],
  );
  return rows[0] ?? null;
}

export const decideBooking = createServerFn({ method: "POST" })
  .validator((input: unknown) =>
    z
      .object({
        id: z.coerce.number().int().positive(),
        decision: z.enum(["approved", "declined"]),
      })
      .parse(input),
  )
  .middleware([authMiddleware])
  .handler(async ({ context, data }) => {
    const booking = await canTouchBooking(context.userId, data.id);
    if (!booking) throw new Error("Booking not found.");
    if (booking.renterId === context.userId && booking.hostId !== context.userId) {
      const sql = await getSql();
      const admin = await sql.query<{ isAdmin: boolean }>(
        `select is_admin as "isAdmin" from profiles where user_id = $1`,
        [context.userId],
      );
      if (!admin[0]?.isAdmin && booking.hostId !== context.userId) {
        throw new Error("Only the host can approve this request.");
      }
    }
    if (booking.status !== "requested") throw new Error("That request is already decided.");
    const sql = await getSql();
    if (data.decision === "approved") {
      await sql.query(
        `update bookings
         set status = 'approved', payout_on = ($2::date + 3)
         where id = $1`,
        [data.id, booking.startDate],
      );
    } else {
      await sql.query(
        `update bookings set status = 'declined', pay_status = 'released' where id = $1`,
        [data.id],
      );
    }
    return { ok: true };
  });

export const cancelBooking = createServerFn({ method: "POST" })
  .validator((input: unknown) => z.object({ id: z.coerce.number().int().positive() }).parse(input))
  .middleware([authMiddleware])
  .handler(async ({ context, data }) => {
    const sql = await getSql();
    const rows = await sql.query<{ id: number }>(
      `update bookings
       set status = 'cancelled', pay_status = case when pay_status = 'paid' then pay_status else 'released' end
       where id = $1 and renter_id = $2 and status in ('requested', 'approved')
       returning id`,
      [data.id, context.userId],
    );
    if (!rows[0]) throw new Error("That stay cannot be cancelled.");
    return { ok: true };
  });

export const recordPayout = createServerFn({ method: "POST" })
  .validator((input: unknown) => z.object({ id: z.coerce.number().int().positive() }).parse(input))
  .middleware([authMiddleware])
  .handler(async ({ context, data }) => {
    const booking = await canTouchBooking(context.userId, data.id);
    if (!booking) throw new Error("Booking not found.");
    if (booking.hostId !== context.userId) {
      const sql = await getSql();
      const admin = await sql.query<{ isAdmin: boolean }>(
        `select is_admin as "isAdmin" from profiles where user_id = $1`,
        [context.userId],
      );
      if (!admin[0]?.isAdmin) throw new Error("Only the host can record a payout.");
    }
    if (booking.status !== "approved") throw new Error("Approve the stay before paying out.");
    const sql = await getSql();
    await sql.query(`update bookings set pay_status = 'paid' where id = $1`, [data.id]);
    return { ok: true };
  });

type BookingRow = {
  id: number;
  listingId: number;
  title: string;
  photo: string;
  place: string;
  region: string;
  category: string;
  sample: boolean;
  renterId: string;
  hostId: string;
  renterName: string;
  hostName: string;
  startDate: string;
  endDate: string;
  nights: number;
  totalCents: number;
  feeCents: number;
  payoutCents: number;
  referralCents: number;
  referrerId: string | null;
  status: string;
  payStatus: string;
  cardLast4: string;
  cardBrand: string;
  note: string;
  stripeId: string | null;
  payoutOn: string | null;
  createdAt: string;
};

const bookingSelect = `
  b.id,
  b.listing_id as "listingId",
  l.title,
  l.photo,
  l.place,
  l.region,
  l.category,
  l.sample,
  b.renter_id as "renterId",
  b.host_id as "hostId",
  coalesce(rp.display_name, 'Renter') as "renterName",
  coalesce(hp.display_name, 'Host') as "hostName",
  b.start_date::text as "startDate",
  b.end_date::text as "endDate",
  b.nights,
  b.total_cents as "totalCents",
  b.fee_cents as "feeCents",
  b.payout_cents as "payoutCents",
  b.referral_cents as "referralCents",
  b.referrer_id as "referrerId",
  b.status,
  b.pay_status as "payStatus",
  b.card_last4 as "cardLast4",
  b.card_brand as "cardBrand",
  b.note,
  b.stripe_id as "stripeId",
  b.payout_on::text as "payoutOn",
  to_char(b.created_at at time zone 'utc', 'YYYY-MM-DD') as "createdAt"
`;

export const myTrips = createServerFn({ method: "GET" })
  .middleware([authMiddleware])
  .handler(async ({ context }) => {
    const sql = await getSql();
    return sql.query<BookingRow>(
      `select ${bookingSelect}
       from bookings b
       join listings l on l.id = b.listing_id
       left join profiles rp on rp.user_id = b.renter_id
       left join profiles hp on hp.user_id = b.host_id
       where b.renter_id = $1
       order by b.id desc`,
      [context.userId],
    );
  });

export const hostInbox = createServerFn({ method: "GET" })
  .middleware([authMiddleware])
  .handler(async ({ context }) => {
    const sql = await getSql();
    return sql.query<BookingRow>(
      `select ${bookingSelect}
       from bookings b
       join listings l on l.id = b.listing_id
       left join profiles rp on rp.user_id = b.renter_id
       left join profiles hp on hp.user_id = b.host_id
       where b.host_id = $1
       order by b.id desc`,
      [context.userId],
    );
  });

export const getTrip = createServerFn({ method: "POST" })
  .validator((input: unknown) => z.object({ id: z.coerce.number().int().positive() }).parse(input))
  .middleware([authMiddleware])
  .handler(async ({ context, data }) => {
    const booking = await canTouchBooking(context.userId, data.id);
    if (!booking) return null;
    const sql = await getSql();
    const rows = await sql.query<BookingRow>(
      `select ${bookingSelect}
       from bookings b
       join listings l on l.id = b.listing_id
       left join profiles rp on rp.user_id = b.renter_id
       left join profiles hp on hp.user_id = b.host_id
       where b.id = $1`,
      [data.id],
    );
    const messages = await sql.query<{
      id: number;
      senderId: string;
      sender: string;
      body: string;
      createdAt: string;
    }>(
      `select m.id, m.sender_id as "senderId",
              coalesce(p.display_name, 'Member') as sender,
              m.body,
              to_char(m.created_at at time zone 'utc', 'YYYY-MM-DD HH24:MI') as "createdAt"
       from messages m
       left join profiles p on p.user_id = m.sender_id
       where m.booking_id = $1
       order by m.id`,
      [data.id],
    );
    const review = await sql.query<{ id: number }>(
      `select id from reviews where booking_id = $1`,
      [data.id],
    );
    const me = await sql.query<{ isAdmin: boolean }>(
      `select is_admin as "isAdmin" from profiles where user_id = $1`,
      [context.userId],
    );
    return {
      booking: rows[0],
      messages,
      reviewed: Boolean(review[0]),
      isHost: rows[0]?.hostId === context.userId,
      isRenter: rows[0]?.renterId === context.userId,
      isAdmin: Boolean(me[0]?.isAdmin),
    };
  });

export const sendMessage = createServerFn({ method: "POST" })
  .validator((input: unknown) =>
    z.object({ id: z.coerce.number().int().positive(), body: z.string().trim().min(1).max(2000) }).parse(input),
  )
  .middleware([authMiddleware])
  .handler(async ({ context, data }) => {
    const booking = await canTouchBooking(context.userId, data.id);
    if (!booking) throw new Error("Booking not found.");
    const sql = await getSql();
    await sql.query(
      `insert into messages (booking_id, sender_id, body) values ($1, $2, $3)`,
      [data.id, context.userId, data.body],
    );
    return { ok: true };
  });

export const addReview = createServerFn({ method: "POST" })
  .validator((input: unknown) =>
    z
      .object({
        id: z.coerce.number().int().positive(),
        rating: z.coerce.number().int().min(1).max(5),
        body: z.string().trim().min(4).max(1000),
      })
      .parse(input),
  )
  .middleware([authMiddleware])
  .handler(async ({ context, data }) => {
    const sql = await getSql();
    const rows = await sql.query<{ listingId: number; status: string }>(
      `select listing_id as "listingId", status from bookings where id = $1 and renter_id = $2`,
      [data.id, context.userId],
    );
    if (!rows[0] || rows[0].status !== "approved") throw new Error("Reviews open after the host approves.");
    await sql.query(
      `insert into reviews (booking_id, listing_id, author_id, rating, body) values ($1, $2, $3, $4, $5)`,
      [data.id, rows[0].listingId, context.userId, data.rating, data.body],
    );
    return { ok: true };
  });

export const referralDesk = createServerFn({ method: "GET" })
  .middleware([authMiddleware])
  .handler(async ({ context }) => {
    const sql = await getSql();
    const profile = await sql.query<Profile>(
      `select ${profileSelect} from profiles where user_id = $1`,
      [context.userId],
    );
    const earned = await sql.query<{ cents: number; stays: number }>(
      `select coalesce(sum(referral_cents), 0)::int as cents, count(*)::int as stays
       from bookings
       where referrer_id = $1 and status = 'approved'`,
      [context.userId],
    );
    const pending = await sql.query<{ cents: number }>(
      `select coalesce(sum(referral_cents), 0)::int as cents
       from bookings
       where referrer_id = $1 and status = 'requested'`,
      [context.userId],
    );
    const people = await sql.query<{ n: number }>(
      `select count(*)::int as n from profiles where referred_by = $1`,
      [context.userId],
    );
    return {
      profile: profile[0] ?? null,
      earnedCents: earned[0]?.cents ?? 0,
      pendingCents: pending[0]?.cents ?? 0,
      stays: earned[0]?.stays ?? 0,
      people: people[0]?.n ?? 0,
    };
  });

export const adminDesk = createServerFn({ method: "GET" })
  .middleware([authMiddleware])
  .handler(async ({ context }) => {
    const sql = await getSql();
    const me = await sql.query<{ isAdmin: boolean }>(
      `select is_admin as "isAdmin" from profiles where user_id = $1`,
      [context.userId],
    );
    if (!me[0]?.isAdmin) return { allowed: false as const };
    const totals = await sql.query<{
      listings: number;
      active: number;
      members: number;
      requested: number;
      approved: number;
      gmv: number;
      fees: number;
      payouts: number;
      referrals: number;
    }>(
      `select
         (select count(*)::int from listings) as listings,
         (select count(*)::int from listings where active) as active,
         (select count(*)::int from profiles where user_id not like 'seed-%') as members,
         (select count(*)::int from bookings where status = 'requested') as requested,
         (select count(*)::int from bookings where status = 'approved') as approved,
         (select coalesce(sum(total_cents),0)::int from bookings where status = 'approved') as gmv,
         (select coalesce(sum(fee_cents),0)::int from bookings where status = 'approved') as fees,
         (select coalesce(sum(payout_cents),0)::int from bookings where status = 'approved') as payouts,
         (select coalesce(sum(referral_cents),0)::int from bookings where status = 'approved') as referrals`,
    );
    const recent = await sql.query<BookingRow>(
      `select ${bookingSelect}
       from bookings b
       join listings l on l.id = b.listing_id
       left join profiles rp on rp.user_id = b.renter_id
       left join profiles hp on hp.user_id = b.host_id
       order by b.id desc
       limit 12`,
    );
    return { allowed: true as const, totals: totals[0], recent, stripe: Boolean(process.env.STRIPE_SECRET_KEY) };
  });
