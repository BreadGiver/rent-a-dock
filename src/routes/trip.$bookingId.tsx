import { useEffect, useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { RedirectToSignIn } from "@/lib/auth/gates";
import { useCurrentUserState } from "@/lib/auth/use-current-user";
import { addReview, cancelBooking, decideBooking, getTrip, recordPayout, sendMessage } from "@/lib/rent/api";
import { money } from "@/lib/rent/pricing";
import { Shell } from "@/components/shell";

export const Route = createFileRoute("/trip/$bookingId")({ component: TripPage });

type TripPayload = NonNullable<Awaited<ReturnType<typeof getTrip>>>;

function TripPage() {
  const { bookingId } = Route.useParams();
  const id = Number(bookingId);
  const { user, isPending } = useCurrentUserState();
  const [trip, setTrip] = useState<TripPayload | null | undefined>(undefined);
  const [body, setBody] = useState("");
  const [review, setReview] = useState("");
  const [rating, setRating] = useState(5);
  const [error, setError] = useState("");

  function load() {
    getTrip({ data: { id } })
      .then((next) => setTrip(next))
      .catch(() => setTrip(null));
  }

  useEffect(() => {
    if (!user) return;
    load();
  }, [user?.id, id]);

  if (isPending) return <Shell><p className="px-4 py-16 text-muted">Checking your account…</p></Shell>;
  if (!user) return <RedirectToSignIn />;
  if (trip === undefined) return <Shell><p className="px-4 py-16 text-muted">Loading the stay…</p></Shell>;
  if (!trip?.booking) return <Shell><p className="px-4 py-16">That booking is not on your account.</p></Shell>;

  const booking = trip.booking;
  const canDecide = booking.status === "requested" && (trip.isHost || trip.isAdmin);
  const stripeNote = booking.stripeId ? "Stripe hold is open." : "Preview hold recorded. Live sites authorize this amount with Stripe.";

  return (
    <Shell>
      <div className="mx-auto grid max-w-5xl gap-6 px-4 py-8 lg:grid-cols-[1.1fr_0.9fr]">
        <div>
          <Link to="/trips" className="text-sm font-semibold text-muted">All trips</Link>
          <img src={booking.photo} alt="" className="mt-3 aspect-[16/9] w-full rounded-3xl object-cover" />
          <h1 className="mt-4 font-display text-4xl">{booking.title}</h1>
          <p className="text-muted">{booking.place} · {booking.region}</p>
          <p className="mt-2 capitalize font-semibold">{booking.status} · card {booking.payStatus}</p>
          <p className="mt-4">{booking.startDate} → {booking.endDate} · {booking.nights} nights</p>
          <dl className="card mt-4 grid gap-2 p-4 text-sm">
            <div className="flex justify-between"><dt>Stay total</dt><dd className="tabular-nums">{money(booking.totalCents)}</dd></div>
            <div className="flex justify-between"><dt>Platform fee 15%</dt><dd className="tabular-nums">{money(booking.feeCents)}</dd></div>
            <div className="flex justify-between font-semibold"><dt>Host keeps 85%</dt><dd className="tabular-nums">{money(booking.payoutCents)}</dd></div>
            {booking.referralCents > 0 ? (
              <div className="flex justify-between text-muted"><dt>Referral share of the fee</dt><dd className="tabular-nums">{money(booking.referralCents)}</dd></div>
            ) : null}
            <div className="flex justify-between"><dt>Card</dt><dd className="capitalize">{booking.cardBrand} ···· {booking.cardLast4}</dd></div>
            <div className="flex justify-between"><dt>Payout date</dt><dd>{booking.payoutOn ?? "Set when the host approves — check-in plus 3 days"}</dd></div>
          </dl>
          <p className="mt-3 text-sm text-muted">{stripeNote}</p>
          {booking.note ? <p className="mt-3 text-sm">Note: {booking.note}</p> : null}
          <p className="mt-3 text-sm text-muted">Renter {booking.renterName} · Host {booking.hostName}</p>
          {canDecide ? (
            <div className="mt-4 flex flex-wrap gap-2">
              <button type="button" className="btn btn-primary" onClick={() => void decideBooking({ data: { id, decision: "approved" } }).then(load).catch((err: unknown) => setError(err instanceof Error ? err.message : "Could not approve."))}>
                Approve
              </button>
              <button type="button" className="btn btn-ghost" onClick={() => void decideBooking({ data: { id, decision: "declined" } }).then(load)}>
                Decline & release hold
              </button>
            </div>
          ) : null}
          {trip.isRenter && (booking.status === "requested" || booking.status === "approved") ? (
            <button type="button" className="btn btn-ghost mt-3" onClick={() => void cancelBooking({ data: { id } }).then(load)}>
              Cancel request
            </button>
          ) : null}
          {(trip.isHost || trip.isAdmin) && booking.status === "approved" && booking.payStatus !== "paid" ? (
            <button type="button" className="btn btn-navy mt-3" onClick={() => void recordPayout({ data: { id } }).then(load)}>
              Record payout
            </button>
          ) : null}
          {error ? <p className="mt-3 text-sm font-semibold text-orange">{error}</p> : null}

          {trip.isRenter && booking.status === "approved" && !trip.reviewed ? (
            <form
              className="card mt-6 p-4"
              onSubmit={(event) => {
                event.preventDefault();
                void addReview({ data: { id, rating, body: review } }).then(load).catch((err: unknown) => setError(err instanceof Error ? err.message : "Review failed."));
              }}
            >
              <h2 className="font-display text-2xl">Leave a review</h2>
              <div className="mt-3 flex gap-2">
                {[1, 2, 3, 4, 5].map((score) => (
                  <button key={score} type="button" className={`h-11 w-11 rounded-full ${rating === score ? "bg-orange font-semibold" : "border border-line"}`} onClick={() => setRating(score)}>
                    {score}
                  </button>
                ))}
              </div>
              <textarea className="field mt-3 min-h-24" value={review} onChange={(e) => setReview(e.target.value)} required minLength={4} />
              <button type="submit" className="btn btn-primary mt-3">Publish review</button>
            </form>
          ) : null}
        </div>

        <section className="card flex min-h-96 flex-col p-4">
          <h2 className="font-display text-2xl">Messages</h2>
          <ul className="mt-3 flex flex-1 flex-col gap-3">
            {trip.messages.length === 0 ? <li className="text-sm text-muted">No messages yet. Say when you will be at the ramp.</li> : null}
            {trip.messages.map((message) => (
              <li key={message.id} className="rounded-2xl bg-paper px-3 py-2">
                <p className="text-xs font-semibold text-muted">{message.sender} · {message.createdAt}</p>
                <p className="mt-1">{message.body}</p>
              </li>
            ))}
          </ul>
          <form
            className="mt-3 flex gap-2"
            onSubmit={(event) => {
              event.preventDefault();
              const text = body.trim();
              if (!text) return;
              setBody("");
              void sendMessage({ data: { id, body: text } }).then(load);
            }}
          >
            <input className="field" value={body} onChange={(e) => setBody(e.target.value)} placeholder="Write the host" />
            <button type="submit" className="btn btn-navy shrink-0">Send</button>
          </form>
        </section>
      </div>
    </Shell>
  );
}
