import { useEffect, useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { SignInGate } from "@/lib/auth/gates";
import { categoryLabel, type Listing } from "@/lib/rent/catalog";
import { getCalendar, getListing, getReviews, requestBooking } from "@/lib/rent/api";
import { money, nightsBetween, quoteStay } from "@/lib/rent/pricing";
import { Shell } from "@/components/shell";
import { StayCalendar } from "@/components/stay-calendar";
import { Disclaimer } from "@/components/disclaimer";

export const Route = createFileRoute("/listing/$listingId")({
  component: ListingPage,
});

function brandOf(number: string) {
  if (number.startsWith("4")) return "visa" as const;
  if (number.startsWith("5")) return "mastercard" as const;
  if (number.startsWith("3")) return "amex" as const;
  if (number.startsWith("6")) return "discover" as const;
  return "card" as const;
}

function ListingPage() {
  const { listingId } = Route.useParams();
  const id = Number(listingId);
  const [listing, setListing] = useState<Listing | null | undefined>(undefined);
  const [reviews, setReviews] = useState<Array<{ id: number; rating: number; body: string; author: string; createdAt: string }>>([]);
  const [booked, setBooked] = useState<string[]>([]);
  const [blocked, setBlocked] = useState<string[]>([]);
  const [start, setStart] = useState("");
  const [end, setEnd] = useState("");
  const [card, setCard] = useState("");
  const [exp, setExp] = useState("");
  const [cvc, setCvc] = useState("");
  const [note, setNote] = useState("");
  const [error, setError] = useState("");
  const [pending, setPending] = useState(false);

  useEffect(() => {
    if (!Number.isFinite(id)) {
      setListing(null);
      return;
    }
    getListing({ data: { id } }).then(setListing).catch(() => setListing(null));
    getReviews({ data: { id } }).then(setReviews).catch(() => setReviews([]));
    getCalendar({ data: { id } })
      .then((cal) => {
        setBooked(cal.booked);
        setBlocked(cal.blocked);
      })
      .catch(() => undefined);
  }, [id]);

  if (listing === undefined) {
    return <Shell><p className="px-4 py-16 text-muted">Loading the listing…</p></Shell>;
  }
  if (!listing) {
    return <Shell><p className="px-4 py-16">That listing has left the harbor.</p></Shell>;
  }

  const nights = start && end ? nightsBetween(start, end) : 0;
  const quote = nights > 0 ? quoteStay(listing.dailyCents, listing.weeklyCents, listing.monthlyCents, nights) : null;
  const digits = card.replace(/\D/g, "");
  const box = `${(listing.lng - 0.08).toFixed(4)},${(listing.lat - 0.05).toFixed(4)},${(listing.lng + 0.08).toFixed(4)},${(listing.lat + 0.05).toFixed(4)}`;

  async function book() {
    setError("");
    if (!quote || !start || !end) {
      setError("Choose a check-in and check-out.");
      return;
    }
    if (digits.length < 13 || digits.length > 19 || !/^\d{2}\/\d{2}$/.test(exp) || cvc.length < 3) {
      setError("Enter the card the way it sits in your wallet. Only the last four are stored.");
      return;
    }
    setPending(true);
    try {
      const result = await requestBooking({
        data: {
          listingId: listing!.id,
          start,
          end,
          last4: digits.slice(-4),
          brand: brandOf(digits),
          note,
        },
      });
      window.location.href = `/trip/${result.id}`;
    } catch (err) {
      setError(err instanceof Error ? err.message : "The hold did not go through.");
      setPending(false);
    }
  }

  return (
    <Shell>
      <div className="mx-auto grid max-w-6xl gap-6 px-4 py-6 lg:grid-cols-5 lg:px-6 lg:py-10">
        <div className="lg:col-span-3">
          <img src={listing.photo} alt="" className="aspect-[16/9] w-full rounded-3xl object-cover" />
          <p className="eyebrow mt-6">{categoryLabel(listing.category)}</p>
          <h1 className="mt-2 font-display text-4xl">{listing.title}</h1>
          <p className="mt-2 text-muted">{listing.place} · {listing.region}</p>
          {listing.address ? <p className="mt-1 text-sm">{listing.address}</p> : null}
          <p className="mt-1 text-sm text-muted">
            {listing.reviewCount > 0 ? `${listing.rating.toFixed(1)} from ${listing.reviewCount} review${listing.reviewCount === 1 ? "" : "s"}` : "No reviews yet"}
          </p>
          {!listing.active ? <p className="mt-3 font-semibold text-orange">This listing is paused.</p> : null}
          <p className="mt-4 leading-relaxed">{listing.description}</p>
          <dl className="mt-6 grid grid-cols-3 gap-3">
            {[
              ["Depth", `${listing.depthFt} ft`],
              ["Length", `${listing.lengthFt} ft`],
              ["Width", `${listing.widthFt} ft`],
            ].map(([label, value]) => (
              <div key={label} className="card p-3">
                <dt className="text-xs font-semibold uppercase tracking-wider text-muted">{label}</dt>
                <dd className="mt-1 font-display text-2xl tabular-nums">{value}</dd>
              </div>
            ))}
          </dl>
          {listing.amenities ? (
            <div className="mt-6">
              <h2 className="font-display text-2xl">On site</h2>
              <ul className="mt-3 flex flex-wrap gap-2">
                {listing.amenities.split(" · ").map((item) => (
                  <li key={item} className="rounded-full border border-line bg-foam px-3 py-2 text-sm">{item}</li>
                ))}
              </ul>
            </div>
          ) : null}
          {listing.rules ? (
            <div className="mt-6">
              <h2 className="font-display text-2xl">House rules</h2>
              <p className="mt-2 text-muted">{listing.rules}</p>
            </div>
          ) : null}
          <div className="mt-6">
            <h2 className="font-display text-2xl">Where to meet</h2>
            <iframe
              title={`Map of ${listing.place}`}
              className="mt-3 h-64 w-full rounded-3xl border border-line"
              src={`https://www.openstreetmap.org/export/embed.html?bbox=${encodeURIComponent(box)}&layer=mapnik&marker=${listing.lat}%2C${listing.lng}`}
            />
            <p className="mt-2 text-sm text-muted">{listing.lat.toFixed(3)}, {listing.lng.toFixed(3)}</p>
          </div>
          <div className="mt-8">
            <h2 className="font-display text-2xl">Reviews</h2>
            {reviews.length === 0 ? <p className="mt-2 text-muted">Be the first to leave the water with something to say.</p> : null}
            <ul className="mt-3 grid gap-3">
              {reviews.map((review) => (
                <li key={review.id} className="card p-4">
                  <p className="text-sm font-semibold">{review.author} · {review.rating}/5 · {review.createdAt}</p>
                  <p className="mt-1">{review.body}</p>
                </li>
              ))}
            </ul>
          </div>
        </div>

        <aside className="card h-fit p-4 sm:p-5 lg:sticky lg:top-6 lg:col-span-2">
          <p className="font-display text-3xl tabular-nums">
            {money(listing.dailyCents)} <span className="font-sans text-base text-muted">/ night</span>
          </p>
          <p className="mt-1 text-sm text-muted">
            Week {money(listing.weeklyCents)} · Month {money(listing.monthlyCents)}
          </p>
          <div className="mt-4">
            <StayCalendar
              booked={booked}
              blocked={blocked}
              start={start}
              end={end}
              onRange={(nextStart, nextEnd) => {
                setStart(nextStart);
                setEnd(nextEnd);
              }}
            />
          </div>
          {quote ? (
            <dl className="mt-4 grid gap-1 text-sm">
              <div className="flex justify-between"><dt>{quote.nights} nights</dt><dd className="tabular-nums">{money(quote.totalCents)}</dd></div>
              <div className="flex justify-between text-muted"><dt>Platform fee 15%</dt><dd className="tabular-nums">{money(quote.feeCents)}</dd></div>
              <div className="flex justify-between font-semibold"><dt>Host keeps</dt><dd className="tabular-nums">{money(quote.payoutCents)}</dd></div>
            </dl>
          ) : (
            <p className="mt-4 text-sm text-muted">Select check-in, then check-out.</p>
          )}
          <p className="mt-4 text-sm text-muted">
            Card hold until the host approves. Decline releases it. Payout is 3 days after check-in. Live cards settle through Stripe.
          </p>
          <SignInGate
            fallback={
              <Link to="/login" className="btn btn-primary mt-4 w-full">Sign in to request</Link>
            }
          >
            <label className="mt-4 block text-sm font-semibold">
              Card number
              <input className="field mt-1 tabular-nums" inputMode="numeric" autoComplete="cc-number" placeholder="4242 4242 4242 4242" value={card} onChange={(e) => setCard(e.target.value)} />
            </label>
            <div className="mt-3 grid grid-cols-2 gap-3">
              <label className="text-sm font-semibold">
                Exp
                <input className="field mt-1" placeholder="12/28" value={exp} onChange={(e) => setExp(e.target.value)} />
              </label>
              <label className="text-sm font-semibold">
                CVC
                <input className="field mt-1" inputMode="numeric" placeholder="123" value={cvc} onChange={(e) => setCvc(e.target.value)} />
              </label>
            </div>
            <label className="mt-3 block text-sm font-semibold">
              Note to the host
              <textarea className="field mt-1 min-h-20" value={note} onChange={(e) => setNote(e.target.value)} />
            </label>
            {error ? <p className="mt-3 text-sm font-semibold text-orange">{error}</p> : null}
            <button type="button" className="btn btn-primary mt-4 w-full" disabled={pending || !listing.active} onClick={() => void book()}>
              {pending ? "Placing hold…" : "Request to book"}
            </button>
            <Disclaimer className="mt-4 text-muted" />
          </SignInGate>
        </aside>
      </div>
    </Shell>
  );
}
