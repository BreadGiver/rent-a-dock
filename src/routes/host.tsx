import { useEffect, useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { RedirectToSignIn } from "@/lib/auth/gates";
import { useCurrentUserState } from "@/lib/auth/use-current-user";
import { hostInbox, myListings, setListingActive } from "@/lib/rent/api";
import type { Listing } from "@/lib/rent/catalog";
import { money } from "@/lib/rent/pricing";
import { Shell } from "@/components/shell";

export const Route = createFileRoute("/host")({ component: HostPage });

type RequestRow = {
  id: number;
  title: string;
  status: string;
  startDate: string;
  endDate: string;
  totalCents: number;
  renterName: string;
};

function HostPage() {
  const { user, isPending } = useCurrentUserState();
  const [listings, setListings] = useState<Listing[]>([]);
  const [requests, setRequests] = useState<RequestRow[]>([]);
  const [error, setError] = useState("");

  function load() {
    myListings()
      .then(setListings)
      .catch((err: unknown) => setError(err instanceof Error ? err.message : "Could not load listings."));
    hostInbox()
      .then((rows) => setRequests(rows))
      .catch(() => setRequests([]));
  }

  useEffect(() => {
    if (!user) return;
    load();
  }, [user?.id]);

  if (isPending) return <Shell><p className="px-4 py-16 text-muted">Checking your account…</p></Shell>;
  if (!user) return <RedirectToSignIn />;

  return (
    <Shell>
      <div className="mx-auto max-w-6xl px-4 py-6 lg:px-6 lg:py-10">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="eyebrow">Host</p>
            <h1 className="mt-2 font-display text-4xl">Your water</h1>
            <p className="mt-2 max-w-xl text-sm text-muted">Free to list. You approve every request. You keep 85%, paid three days after check-in.</p>
          </div>
          <Link to="/list-new" className="btn btn-primary">New listing</Link>
        </div>
        {error ? <p className="mt-4 font-semibold text-orange">{error}</p> : null}

        <h2 className="mt-10 font-display text-2xl">Requests</h2>
        {requests.length === 0 ? <p className="mt-2 text-sm text-muted">No one has requested your listings yet.</p> : null}
        <ul className="mt-3 grid gap-3">
          {requests.map((row) => (
            <li key={row.id}>
              <Link to="/trip/$bookingId" params={{ bookingId: String(row.id) }} className="card flex flex-wrap items-center justify-between gap-3 p-4">
                <div>
                  <p className="font-semibold">{row.title}</p>
                  <p className="text-sm text-muted">{row.renterName} · {row.startDate} → {row.endDate}</p>
                </div>
                <p className="text-sm font-semibold capitalize">{row.status} · {money(row.totalCents)}</p>
              </Link>
            </li>
          ))}
        </ul>

        <h2 className="mt-10 font-display text-2xl">Listings</h2>
        <ul className="mt-3 grid gap-4">
          {listings.map((listing) => (
            <li key={listing.id} className="card flex flex-col gap-4 p-4 sm:flex-row">
              <img src={listing.photo} alt="" className="h-32 w-full rounded-2xl object-cover sm:w-48" />
              <div className="flex-1">
                <p className="font-display text-2xl">{listing.title}</p>
                <p className="text-sm text-muted">{listing.place}{listing.address ? ` · ${listing.address}` : ""} · {money(listing.dailyCents)} / night · {listing.active ? "Open" : "Paused"}</p>
                <div className="mt-3 flex flex-wrap gap-2">
                  <Link to="/edit/$listingId" params={{ listingId: String(listing.id) }} className="btn btn-ghost">Edit</Link>
                  <button
                    type="button"
                    className="btn btn-navy"
                    onClick={() => {
                      void setListingActive({ data: { id: listing.id, active: !listing.active } }).then(load);
                    }}
                  >
                    {listing.active ? "Turn off" : "Turn on"}
                  </button>
                </div>
              </div>
            </li>
          ))}
        </ul>
        {listings.length === 0 ? <p className="mt-3 text-sm text-muted">You have not listed anything yet.</p> : null}
      </div>
    </Shell>
  );
}
