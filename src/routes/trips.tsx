import { useEffect, useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { RedirectToSignIn } from "@/lib/auth/gates";
import { useCurrentUserState } from "@/lib/auth/use-current-user";
import { myTrips } from "@/lib/rent/api";
import { categoryLabel } from "@/lib/rent/catalog";
import { money } from "@/lib/rent/pricing";
import { Shell } from "@/components/shell";

export const Route = createFileRoute("/trips")({ component: TripsPage });

type Trip = {
  id: number;
  title: string;
  photo: string;
  place: string;
  category: string;
  startDate: string;
  endDate: string;
  status: string;
  payStatus: string;
  totalCents: number;
};

function TripsPage() {
  const { user, isPending } = useCurrentUserState();
  const [trips, setTrips] = useState<Trip[]>([]);

  useEffect(() => {
    if (!user) return;
    myTrips().then(setTrips).catch(() => setTrips([]));
  }, [user?.id]);

  if (isPending) return <Shell><p className="px-4 py-16 text-muted">Checking your account…</p></Shell>;
  if (!user) return <RedirectToSignIn />;

  return (
    <Shell>
      <div className="mx-auto max-w-3xl px-4 py-6 lg:max-w-5xl lg:px-6 lg:py-10">
        <p className="eyebrow">Trips</p>
        <h1 className="mt-2 font-display text-4xl">Your requests</h1>
        {trips.length === 0 ? <p className="mt-4 text-muted">No stays yet. Explore the harbor and request a slip.</p> : null}
        <ul className="mt-6 grid gap-3 lg:grid-cols-2">
          {trips.map((trip) => (
            <li key={trip.id}>
              <Link to="/trip/$bookingId" params={{ bookingId: String(trip.id) }} className="card flex gap-4 p-3">
                <img src={trip.photo} alt="" className="h-24 w-28 rounded-2xl object-cover" />
                <div>
                  <p className="text-xs font-semibold uppercase tracking-wider text-muted">{categoryLabel(trip.category)}</p>
                  <p className="font-display text-xl">{trip.title}</p>
                  <p className="text-sm text-muted">{trip.place} · {trip.startDate} → {trip.endDate}</p>
                  <p className="mt-1 text-sm font-semibold capitalize">{trip.status} · {trip.payStatus} · {money(trip.totalCents)}</p>
                </div>
              </Link>
            </li>
          ))}
        </ul>
      </div>
    </Shell>
  );
}
